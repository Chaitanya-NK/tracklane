import { createHash, randomBytes } from "node:crypto";
import { expect, type APIRequestContext, test } from "@playwright/test";
import { db } from "@tracklane/db";

/**
 * REST API v1: release and components on issues, as an import script uses them.
 * Fixtures go straight into the database (tokens, a second project, a webhook) and are removed
 * afterwards. The second project is archived, so no other test or page ever lists it.
 */

const created: string[] = [];
let write = "";
let read = "";
let otherProjectId = "";
let webhookId = "";

async function token(workspaceId: string, userId: string, scope: "read" | "write") {
  const value = `tl_${randomBytes(32).toString("base64url")}`;
  await db.apiToken.create({
    data: {
      workspaceId,
      userId,
      name: `e2e ${scope}`,
      scope,
      prefix: value.slice(0, 10),
      tokenHash: createHash("sha256").update(value).digest("hex"),
    },
  });
  return value;
}

test.beforeAll(async () => {
  const workspace = await db.workspace.findUniqueOrThrow({
    where: { slug: "acme" },
    select: { id: true },
  });
  const user = await db.user.findUniqueOrThrow({
    where: { email: "demo@tracklane.dev" },
    select: { id: true },
  });
  write = await token(workspace.id, user.id, "write");
  read = await token(workspace.id, user.id, "read");
  const other = await db.project.create({
    data: {
      workspaceId: workspace.id,
      key: `APX${Date.now().toString(36).slice(-4).toUpperCase()}`,
      name: "API fixtures",
      archivedAt: new Date(),
      releases: { create: { name: "9.9" } },
      components: { create: { name: "Elsewhere" } },
    },
    select: { id: true },
  });
  otherProjectId = other.id;
  webhookId = (
    await db.webhook.create({
      data: {
        workspaceId: workspace.id,
        url: "https://hooks.example.invalid/tracklane",
        secret: "e2e",
        events: ["issue.created"],
        // Disabled once the test has read its delivery, so nothing ever tries to send it.
        active: true,
      },
      select: { id: true },
    })
  ).id;
});

test.afterAll(async ({ request }) => {
  for (const key of created) {
    await request.delete(`/api/v1/issues/${key}`, { headers: auth(write) });
  }
  await db.webhook.deleteMany({ where: { id: webhookId } });
  await db.project.deleteMany({ where: { id: otherProjectId } });
  await db.apiToken.deleteMany({ where: { name: { startsWith: "e2e " } } });
});

const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

async function createIssue(request: APIRequestContext, body: Record<string, unknown>) {
  const res = await request.post("/api/v1/issues", {
    headers: auth(write),
    data: { project: "WEB", title: "API import check", ...body },
  });
  const json = await res.json();
  if (res.ok()) created.push(json.data.key);
  return { res, json };
}

test("create sets the release and components; GET shows them; the webhook carries them", async ({
  request,
}) => {
  const { res, json } = await createIssue(request, {
    release: "1.5",
    // Any case, as the request asks.
    components: ["api", "Web app"],
  });
  expect(res.status()).toBe(201);
  expect(json.data.release).toMatchObject({ name: "1.5" });
  expect(json.data.components).toEqual(["API", "Web app"]);

  const fresh = await (
    await request.get(`/api/v1/issues/${json.data.key}`, { headers: auth(write) })
  ).json();
  expect(fresh.data.release.name).toBe("1.5");
  expect(fresh.data.components).toEqual(["API", "Web app"]);

  const delivery = await db.webhookDelivery.findFirstOrThrow({
    where: { webhookId, event: "issue.created" },
    orderBy: { createdAt: "desc" },
    select: { payload: true },
  });
  await db.webhook.update({ where: { id: webhookId }, data: { active: false } });
  const payload = delivery.payload as { data: { issue: { key: string; components: string[] } } };
  expect(payload.data.issue.key).toBe(json.data.key);
  expect(payload.data.issue.components).toEqual(["API", "Web app"]);
});

test("update changes, clears and replaces the release and components, with history", async ({
  request,
}) => {
  const { json } = await createIssue(request, { release: "1.5", components: ["API"] });
  const key = json.data.key as string;
  const patch = (data: Record<string, unknown>) =>
    request.patch(`/api/v1/issues/${key}`, { headers: auth(write), data });

  let res = await patch({ release: "2.0", components: ["web APP"] });
  expect(res.status()).toBe(200);
  let body = await res.json();
  expect(body.data.release.name).toBe("2.0");
  expect(body.data.components).toEqual(["Web app"]);

  res = await patch({ release: null, components: [] });
  body = await res.json();
  expect(body.data.release).toBeNull();
  expect(body.data.components).toEqual([]);

  // Leaving them out changes nothing.
  await patch({ release: "1.4", components: ["API"] });
  body = await (await patch({ title: "API import check (renamed)" })).json();
  expect(body.data.release.name).toBe("1.4");
  expect(body.data.components).toEqual(["API"]);

  const issue = await db.issue.findFirstOrThrow({
    where: { project: { key: "WEB" }, number: Number(key.split("-")[1]) },
    select: { activities: { select: { field: true, toValue: true } } },
  });
  expect(issue.activities).toEqual(
    expect.arrayContaining([
      { field: "release", toValue: "2.0" },
      { field: "components", toValue: "Web app" },
      { field: "release", toValue: null },
      { field: "components", toValue: null },
    ]),
  );
});

test("unknown, archived and other projects' names are 422 and create nothing", async ({
  request,
}) => {
  const before = await db.issue.count({ where: { project: { key: "WEB" } } });
  const cases: [Record<string, unknown>, string, RegExp][] = [
    [{ release: "0.10.0" }, "release", /There's no release called 0\.10\.0/],
    [
      { components: ["core", "API", "docs-site"] },
      "components",
      /Unknown components: core, docs-site/,
    ],
    [{ release: "9.9" }, "release", /no release called 9\.9/],
    [{ components: ["Elsewhere"] }, "components", /Unknown components: Elsewhere/],
  ];
  for (const [body, field, message] of cases) {
    const { res, json } = await createIssue(request, body);
    expect(res.status(), JSON.stringify(body)).toBe(422);
    expect(json.error).toMatchObject({ code: "validation_failed", field });
    expect(json.error.message).toMatch(message);
  }
  expect(await db.issue.count({ where: { project: { key: "WEB" } } })).toBe(before);

  const archived = await db.release.create({
    data: {
      projectId: (await db.project.findFirstOrThrow({ where: { key: "WEB" } })).id,
      name: `old-${Date.now()}`,
      status: "archived",
    },
  });
  try {
    const { res, json } = await createIssue(request, { release: archived.name });
    expect(res.status()).toBe(422);
    expect(json.error).toMatchObject({ field: "release" });
  } finally {
    await db.release.delete({ where: { id: archived.id } });
  }
});

test("projects list components and releases; a read-only token can't write", async ({
  request,
}) => {
  const res = await request.get("/api/v1/projects", { headers: auth(read) });
  expect(res.status()).toBe(200);
  const web = (await res.json()).data.find((p: { key: string }) => p.key === "WEB");
  expect(web.components).toEqual(
    expect.arrayContaining([
      { name: "API", description: "Public REST API", lead: null },
      expect.objectContaining({
        name: "Web app",
        lead: expect.objectContaining({ name: expect.any(String) }),
      }),
    ]),
  );
  expect(web.releases.map((r: { name: string }) => r.name)).toEqual(["1.4", "1.5", "2.0"]);
  expect(web.releases[0]).toMatchObject({ status: "released", releaseDate: expect.any(String) });

  const denied = await request.post("/api/v1/issues", {
    headers: auth(read),
    data: { project: "WEB", title: "Nope", release: "1.5" },
  });
  expect(denied.status()).toBe(403);
});
