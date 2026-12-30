import { checkDatabase } from "@tracklane/db";
import { connection, NextResponse } from "next/server";

/**
 * Liveness/readiness probe for the dev container, CI and Docker healthchecks. `version` is
 * the release in the image (APP_VERSION), so a deployment can tell when the new one is live.
 */
export async function GET() {
  await connection();
  const database = await checkDatabase();
  return NextResponse.json(
    { ok: database.ok, service: "web", version: process.env.APP_VERSION ?? "dev", database },
    { status: database.ok ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
