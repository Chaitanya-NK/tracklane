import "server-only";

/**
 * Which build of Tracklane is running. Production images get these from Jenkins at build time
 * (scripts/ci.sh image); anywhere else they read "dev".
 */
export interface Release {
  version: string;
  commit: string | null;
  build: string | null;
  builtAt: string | null;
}

export function getRelease(): Release {
  return {
    version: process.env.APP_VERSION || "dev",
    commit: process.env.APP_COMMIT || null,
    build: process.env.APP_BUILD || null,
    builtAt: process.env.APP_BUILT_AT || null,
  };
}

/** "v0.2.0 · build 7", or "dev" outside a release image. */
export function releaseLabel(release: Release = getRelease()): string {
  return release.build ? `${release.version} · build ${release.build}` : release.version;
}
