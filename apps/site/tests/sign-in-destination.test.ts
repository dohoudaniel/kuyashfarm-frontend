import { describe, expect, it } from "vitest";

import { backOfficeHref, destinationAfterSignIn, homeApp, type AppUrls } from "@kuyash/auth/destination";

/**
 * SA-5 (spec 23 §4): after signing in on the site, the account decides the
 * destination. Administrators go to the admin app, staff to the staff app,
 * drivers to the driver app, everyone else where `?next=` says.
 *
 * The open-redirect fix (F7) must survive: an absolute `next` is followed only
 * when it is on the person's own app. Every other host is refused.
 */

const URLS: AppUrls = {
  admin: "https://admin.kuyashfarm.com",
  staff: "https://staff.kuyashfarm.com",
  driver: "https://driver.kuyashfarm.com",
};

const admin = { apps: ["admin"] };
const staff = { apps: ["staff"] };
const driver = { apps: ["driver"] };
const adminWhoDrives = { apps: ["admin", "driver"] };
const customer = { apps: [] as string[] };

describe("which app an account belongs in", () => {
  it.each([
    [admin, "admin"],
    [staff, "staff"],
    [driver, "driver"],
    // Decision 1 (10 December 2026): the back office wins.
    [adminWhoDrives, "admin"],
    [{ apps: ["staff", "driver"] }, "staff"],
    [customer, null],
  ])("%j → %s", (user, app) => {
    expect(homeApp(user, URLS)).toBe(app);
  });

  it("is none while the app's address is not configured", () => {
    // Production before its apps exist: sign-in behaves as it always did.
    expect(homeApp(admin, {})).toBeNull();
    expect(homeApp(adminWhoDrives, { driver: URLS.driver })).toBeNull();
  });

  it("is none for an address that is not an http(s) origin", () => {
    expect(homeApp(admin, { admin: "javascript:alert(1)" })).toBeNull();
    expect(homeApp(admin, { admin: "admin.kuyashfarm.com" })).toBeNull();
  });

  it("is none for a missing user", () => {
    expect(homeApp(null, URLS)).toBeNull();
    expect(homeApp(undefined, URLS)).toBeNull();
  });
});

describe("where sign-in sends you", () => {
  it.each([
    [admin, "https://admin.kuyashfarm.com/"],
    [staff, "https://staff.kuyashfarm.com/"],
    [driver, "https://driver.kuyashfarm.com/"],
    [adminWhoDrives, "https://admin.kuyashfarm.com/"],
    // Owner, 16 December 2026: a customer lands on their own Home, not the
    // public home page.
    [customer, "/account"],
  ])("with no next: %j → %s", (user, to) => {
    expect(destinationAfterSignIn(user, null, URLS)).toBe(to);
  });

  it("keeps a next on the person's own app", () => {
    const next = "https://admin.kuyashfarm.com/orders/KF-1042?tab=items";
    expect(destinationAfterSignIn(admin, next, URLS)).toBe(next);
  });

  it("refuses a next on somebody else's app", () => {
    expect(destinationAfterSignIn(staff, "https://admin.kuyashfarm.com/settings", URLS)).toBe(
      "https://staff.kuyashfarm.com/",
    );
    expect(destinationAfterSignIn(driver, "https://staff.kuyashfarm.com/orders", URLS)).toBe(
      "https://driver.kuyashfarm.com/",
    );
  });

  it.each([
    "https://evil.example/",
    "https://admin.kuyashfarm.com.evil.example/",
    "http://admin.kuyashfarm.com/",
    "https://admin.kuyashfarm.com@evil.example/",
    "//admin.kuyashfarm.com/",
    "javascript:alert(1)",
  ])("refuses %s", (next) => {
    expect(destinationAfterSignIn(admin, next, URLS)).toBe("https://admin.kuyashfarm.com/");
    expect(destinationAfterSignIn(customer, next, URLS)).toBe("/account");
  });

  it("moves the site's old back-office addresses to the same screen on the app", () => {
    expect(destinationAfterSignIn(admin, "/admin", URLS)).toBe("https://admin.kuyashfarm.com/");
    expect(destinationAfterSignIn(admin, "/admin/orders?status=paid", URLS)).toBe(
      "https://admin.kuyashfarm.com/orders?status=paid",
    );
    expect(destinationAfterSignIn(staff, "/admin/delivery", URLS)).toBe(
      "https://staff.kuyashfarm.com/delivery",
    );
    expect(destinationAfterSignIn(driver, "/driver", URLS)).toBe("https://driver.kuyashfarm.com/");
  });

  it("does not read /administrators as the back office", () => {
    expect(destinationAfterSignIn(admin, "/administrators", URLS)).toBe("/administrators");
  });

  it("keeps a customer page someone signed in to reach", () => {
    // The shop's own sign-in prompts (orders, saved, checkout) still work for
    // a member of staff who also buys from the farm.
    expect(destinationAfterSignIn(admin, "/orders/KF-1042", URLS)).toBe("/orders/KF-1042");
    expect(destinationAfterSignIn(customer, "/saved", URLS)).toBe("/saved");
  });

  it("treats a next of the home page as no next", () => {
    // `withNext` never writes `?next=/`, so one only comes from a hand-made
    // link; the customer still lands on their Home.
    expect(destinationAfterSignIn(customer, "/", URLS)).toBe("/account");
  });

  it("sends a driver who followed an old /admin link to the driver app", () => {
    expect(destinationAfterSignIn(driver, "/admin/orders", URLS)).toBe(
      "https://driver.kuyashfarm.com/",
    );
  });

  it("behaves as before while no app is configured", () => {
    expect(destinationAfterSignIn(admin, "/admin/orders", {})).toBe("/admin/orders");
    // Until the app is configured, a member of staff signs in as a customer
    // does, so they land on their own Home too.
    expect(destinationAfterSignIn(admin, "https://admin.kuyashfarm.com/", {})).toBe("/account");
    expect(destinationAfterSignIn(admin, null, {})).toBe("/account");
  });
});

describe("the site's Back office link (SA-6)", () => {
  it("opens the person's own app", () => {
    expect(backOfficeHref({ apps: ["admin"], admin_url: "/admin" }, URLS)).toBe(
      "https://admin.kuyashfarm.com/",
    );
    expect(backOfficeHref({ apps: ["staff"], admin_url: "/admin" }, URLS)).toBe(
      "https://staff.kuyashfarm.com/",
    );
  });

  it("stays on the site while the app is not configured", () => {
    expect(backOfficeHref({ apps: ["staff"], admin_url: "/admin" }, {})).toBe("/admin");
  });
});
