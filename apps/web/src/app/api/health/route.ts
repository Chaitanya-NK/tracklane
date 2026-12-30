import { checkDatabase } from "@tracklane/db";
import { connection, NextResponse } from "next/server";
import { getRelease } from "@/config/release";

/**
 * Liveness/readiness probe for the dev container, CI and Docker healthchecks. `version`,
 * `commit`, `build` and `builtAt` say which image runs, so a deployment can tell when the new
 * one is live and the smoke test can check it is the build it expects.
 */
export async function GET() {
  await connection();
  const database = await checkDatabase();
  const { version, commit, build, builtAt } = getRelease();
  return NextResponse.json(
    { ok: database.ok, service: "web", version, commit, build, builtAt, database },
    { status: database.ok ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
