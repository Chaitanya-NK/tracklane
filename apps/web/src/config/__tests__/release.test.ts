import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { getRelease, releaseLabel } = await import("../release");

describe("release", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("reads dev outside a release image", () => {
    vi.stubEnv("APP_VERSION", "");
    vi.stubEnv("APP_BUILD", "");
    expect(getRelease()).toMatchObject({ version: "dev", build: null, commit: null });
    expect(releaseLabel()).toBe("dev");
  });

  it("names the version and the build", () => {
    vi.stubEnv("APP_VERSION", "v0.2.0");
    vi.stubEnv("APP_BUILD", "7");
    vi.stubEnv("APP_COMMIT", "0123456789abcdef");
    expect(getRelease()).toMatchObject({
      version: "v0.2.0",
      build: "7",
      commit: "0123456789abcdef",
    });
    expect(releaseLabel()).toBe("v0.2.0 · build 7");
  });
});
