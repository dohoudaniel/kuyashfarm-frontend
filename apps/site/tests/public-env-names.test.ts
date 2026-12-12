import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * The browser's variables have plain names (owner decision, 10 December 2026):
 * `API_URL`, not `NEXT_PUBLIC_API_URL`. next.config.ts builds them into the
 * bundle through `env`, and still reads each old name when the new one is
 * unset, so a Vercel project not yet renamed keeps building the same site.
 */

async function loadConfig() {
  vi.resetModules();
  return (await import("@/next.config")).default;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("public variables without the NEXT_PUBLIC_ prefix", () => {
  it("builds the plain names into the bundle", async () => {
    vi.stubEnv("API_URL", "https://staging.api.kuyashfarm.com/api/v1");
    vi.stubEnv("SITE_URL", "https://staging.kuyashfarm.com");
    vi.stubEnv("SESSION_HINT_COOKIE", "kuyash_session_staging");

    const config = await loadConfig();

    expect(config.env).toMatchObject({
      API_URL: "https://staging.api.kuyashfarm.com/api/v1",
      SITE_URL: "https://staging.kuyashfarm.com",
      SESSION_HINT_COOKIE: "kuyash_session_staging",
    });
  });

  it("falls back to the old name, and the new one wins when both are set", async () => {
    vi.stubEnv("API_URL", "");
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.kuyashfarm.com/api/v1");
    vi.stubEnv("SITE_URL", "https://kuyashfarm.com");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://old.example");

    const config = await loadConfig();

    expect(config.env?.API_URL).toBe("https://api.kuyashfarm.com/api/v1");
    expect(config.env?.SITE_URL).toBe("https://kuyashfarm.com");
  });

  it("builds nothing server-only into the bundle", async () => {
    vi.stubEnv("REVALIDATE_SECRET", "x".repeat(64));
    vi.stubEnv("SITE_SERVER_TOKEN", "y".repeat(64));

    const config = await loadConfig();

    expect(Object.keys(config.env ?? {})).not.toContain("REVALIDATE_SECRET");
    expect(Object.keys(config.env ?? {})).not.toContain("SITE_SERVER_TOKEN");
  });
});
