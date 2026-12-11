import { existsSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The admin, staff and driver apps (spec 23 §8, SA-2).
 *
 * The apps mount the same screens from packages/backoffice. These pin which
 * screens each one has, that every one of their responses refuses indexing
 * and carries the site's security headers, and what the guards do.
 */

const APPS = join(__dirname, "..", "..");

/**
 * The screen paths an app has a page for: "/" for app/page.tsx, "/orders" for
 * app/orders/page.tsx. A page under a dynamic segment, such as one order at
 * app/orders/[orderNumber] (SA-8c), belongs to its screen and is not one.
 */
function pagesOf(app: string): string[] {
  const root = join(APPS, app, "app");
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) {
        if (!/^\[.+\]$/.test(entry)) walk(path);
      }
      else if (entry === "page.tsx") {
        const folder = relative(root, dir).split(sep).join("/");
        out.push(folder ? `/${folder}` : "/");
      }
    }
  };
  walk(root);
  return out.sort();
}

const auth = vi.hoisted(() => ({
  state: {
    isLoading: false,
    isAuthenticated: true,
    isBackOffice: true,
    user: { role: "STAFF", is_driver: false } as { role: string; is_driver: boolean },
  },
}));
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => auth.state,
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@kuyash/backoffice/driver/DriverClient", () => ({ default: () => <p>today&apos;s round</p> }));

const { ADMIN_APP_SCREENS, STAFF_APP_SCREENS } = await import("@kuyash/backoffice/apps");
const { AdminGuard } = await import("@kuyash/backoffice/AdminGuard");
const { DriverApp } = await import("@kuyash/backoffice/driver/DriverApp");

describe("the screens each app mounts", () => {
  it("are every screen in the admin app", () => {
    expect(pagesOf("admin")).toEqual([...ADMIN_APP_SCREENS].sort());
  });

  it("leave out the administrator's screens in the staff app", () => {
    const pages = pagesOf("staff");
    expect(pages).toEqual([...STAFF_APP_SCREENS].sort());
    // Spec 23 §9.3: no Staff, Tiers and states, Settings or System. Spec 24
    // §3: the customer lists (Users, Newsletter) are an administrator's.
    for (const screen of ["/staff", "/distribution", "/settings", "/system", "/users", "/subscribers"]) {
      expect(pages).not.toContain(screen);
    }
    expect(pages).toContain("/orders");
  });

  it("are one page in the driver app, and no back-office screen", () => {
    expect(pagesOf("driver")).toEqual(["/"]);
  });
});

describe("every response of every back-office app", () => {
  const saved = { ...process.env };
  beforeEach(() => {
    vi.resetModules();
    process.env.API_URL = "https://api.example.invalid/api/v1";
    process.env.SITE_URL = "https://kuyashfarm.example.invalid";
  });
  afterEach(() => {
    process.env = { ...saved };
  });

  it.each(["admin", "staff", "driver"])("refuses indexing and carries the security headers (%s)", async (app) => {
    const config = (await import(`../../${app}/next.config.ts`)).default;
    const rules = await config.headers();
    const all = rules.find((rule: { source: string }) => rule.source === "/:path*");
    const headers = Object.fromEntries(
      all.headers.map((header: { key: string; value: string }) => [header.key, header.value]),
    );
    expect(headers["X-Robots-Tag"]).toBe("noindex, nofollow");
    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
    expect(headers["Content-Security-Policy"]).toContain("connect-src 'self' https://api.example.invalid");
    expect(existsSync(join(APPS, app, "app", "robots.ts"))).toBe(true);
  });

  it.each(["admin", "staff"])("serves the site's photographs from the site (%s)", async (app) => {
    const config = (await import(`../../${app}/next.config.ts`)).default;
    expect(await config.rewrites()).toEqual([
      { source: "/images/:path*", destination: "https://kuyashfarm.example.invalid/images/:path*" },
    ]);
  });
});

describe("the admin app's guard", () => {
  beforeEach(() => {
    auth.state = {
      isLoading: false,
      isAuthenticated: true,
      isBackOffice: true,
      user: { role: "STAFF", is_driver: false },
    };
  });

  it("turns staff away from the admin app, saying why", () => {
    render(<AdminGuard administratorsOnly>admin screens</AdminGuard>);
    expect(screen.getByRole("heading", { name: "This back office is for administrators" })).toBeInTheDocument();
    expect(screen.queryByText("admin screens")).not.toBeInTheDocument();
  });

  describe("with an old bookmark (SA-6)", () => {
    afterEach(() => {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    });

    it("offers a member of staff the same screen in the staff app", () => {
      vi.stubEnv("STAFF_APP_URL", "https://staff.kuyashfarm.com");
      vi.stubGlobal("location", { ...window.location, pathname: "/orders/KF-1042", search: "?tab=items" });
      auth.state.user = { role: "STAFF", is_driver: false, apps: ["staff"] } as typeof auth.state.user;
      render(<AdminGuard administratorsOnly>admin screens</AdminGuard>);
      expect(screen.getByRole("link", { name: "Open the staff back office" })).toHaveAttribute(
        "href",
        "https://staff.kuyashfarm.com/orders/KF-1042?tab=items",
      );
    });

    it("sends staff to the staff app's overview for a screen it does not have", () => {
      vi.stubEnv("STAFF_APP_URL", "https://staff.kuyashfarm.com");
      vi.stubGlobal("location", { ...window.location, pathname: "/settings", search: "" });
      auth.state.user = { role: "STAFF", is_driver: false, apps: ["staff"] } as typeof auth.state.user;
      render(<AdminGuard administratorsOnly>admin screens</AdminGuard>);
      expect(screen.getByRole("link", { name: "Open the staff back office" })).toHaveAttribute(
        "href",
        "https://staff.kuyashfarm.com/",
      );
    });

    it("offers a driver the driver app", () => {
      vi.stubEnv("DRIVER_APP_URL", "https://driver.kuyashfarm.com");
      auth.state = {
        isLoading: false,
        isAuthenticated: true,
        isBackOffice: false,
        user: { role: "CUSTOMER", is_driver: true, apps: ["driver"] } as typeof auth.state.user,
      };
      render(<AdminGuard administratorsOnly>admin screens</AdminGuard>);
      expect(screen.getByRole("link", { name: "Open today's round" })).toHaveAttribute(
        "href",
        "https://driver.kuyashfarm.com/",
      );
    });
  });
});

describe("the driver app", () => {
  const assign = vi.fn();
  beforeEach(() => {
    assign.mockReset();
    vi.stubGlobal("location", { ...window.location, href: "https://driver.example.invalid/", assign });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows today's round to a driver", () => {
    auth.state = { isLoading: false, isAuthenticated: true, isBackOffice: false, user: { role: "CUSTOMER", is_driver: true } };
    render(<DriverApp siteUrl="https://kuyashfarm.example.invalid" />);
    expect(screen.getByText("today's round")).toBeInTheDocument();
  });

  it("tells somebody without a round, plainly", () => {
    auth.state = { isLoading: false, isAuthenticated: true, isBackOffice: false, user: { role: "CUSTOMER", is_driver: false } };
    render(<DriverApp siteUrl="https://kuyashfarm.example.invalid" />);
    expect(screen.getByRole("heading", { name: "This app is for drivers" })).toBeInTheDocument();
    expect(screen.queryByText("today's round")).not.toBeInTheDocument();
  });

  it("sends somebody signed out to sign in on the site, and back", () => {
    auth.state = { isLoading: false, isAuthenticated: false, isBackOffice: false, user: { role: "CUSTOMER", is_driver: false } };
    render(<DriverApp siteUrl="https://kuyashfarm.example.invalid" />);
    expect(assign).toHaveBeenCalledWith(
      "https://kuyashfarm.example.invalid/login?next=https%3A%2F%2Fdriver.example.invalid%2F",
    );
  });
});
