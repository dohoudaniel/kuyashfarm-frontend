import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * SA-6, step one (spec 23 §4; owner's choice of two steps, 10 December 2026):
 * the site's back-office addresses move to the apps, keeping their path, so
 * bookmarks and emailed links still work. Only where the app's address is set:
 * a site built without it keeps its back office at /admin, unchanged.
 */

type Redirect = { source: string; destination: string; permanent: boolean };

async function redirects(): Promise<Redirect[]> {
  vi.resetModules();
  const config = (await import("@/next.config")).default;
  return (await config.redirects!()) as Redirect[];
}

function to(rules: Redirect[], source: string): Redirect | undefined {
  return rules.find((rule) => rule.source === source);
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("without the apps' addresses", () => {
  it("keeps the back office on the site", async () => {
    vi.stubEnv("ADMIN_APP_URL", "");
    vi.stubEnv("DRIVER_APP_URL", "");
    const rules = await redirects();

    expect(to(rules, "/admin")).toBeUndefined();
    expect(to(rules, "/admin/:path*")).toBeUndefined();
    expect(to(rules, "/driver")).toBeUndefined();
    expect(to(rules, "/admin/wholesale-applications")).toEqual({
      source: "/admin/wholesale-applications",
      destination: "/admin/applications",
      permanent: false,
    });
  });
});

describe("with the admin app's address", () => {
  it("sends every back-office address to the same screen on the app", async () => {
    vi.stubEnv("ADMIN_APP_URL", "https://admin.kuyashfarm.com");
    const rules = await redirects();

    expect(to(rules, "/admin")).toEqual({
      source: "/admin",
      destination: "https://admin.kuyashfarm.com/",
      permanent: true,
    });
    expect(to(rules, "/admin/:path*")).toEqual({
      source: "/admin/:path*",
      destination: "https://admin.kuyashfarm.com/:path*",
      permanent: true,
    });
  });

  it("sends the oldest address straight to its screen, before the general rule", async () => {
    vi.stubEnv("ADMIN_APP_URL", "https://admin.kuyashfarm.com");
    const rules = await redirects();
    const old = rules.findIndex((rule) => rule.source === "/admin/wholesale-applications");

    expect(rules[old].destination).toBe("https://admin.kuyashfarm.com/applications");
    expect(old).toBeLessThan(rules.findIndex((rule) => rule.source === "/admin/:path*"));
  });

  it("ignores an address that is not an origin", async () => {
    // check-env refuses it before a deploy; the build must not trust it either.
    vi.stubEnv("ADMIN_APP_URL", "https://admin.kuyashfarm.com/admin");
    expect(to(await redirects(), "/admin")).toBeUndefined();
  });
});

describe("with the driver app's address", () => {
  it("sends /driver to the driver app", async () => {
    vi.stubEnv("DRIVER_APP_URL", "https://driver.kuyashfarm.com");
    const rules = await redirects();

    expect(to(rules, "/driver")).toEqual({
      source: "/driver",
      destination: "https://driver.kuyashfarm.com/",
      permanent: true,
    });
  });
});
