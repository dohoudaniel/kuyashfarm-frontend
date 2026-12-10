import { describe, expect, it } from "vitest";

import { routingHelpers, screenOf } from "@kuyash/backoffice/routing";
import { ALL_SCREENS, navFor } from "@kuyash/backoffice/nav";

/**
 * The same back-office screens run under /admin on the site and at the root
 * of admin. and staff.kuyashfarm.com (spec 23, SA-2). These pin how a screen
 * path becomes an address in each place.
 */

const site = routingHelpers({ base: "/admin", siteUrl: "" });
const admin = routingHelpers({ base: "", siteUrl: "https://kuyashfarm.com" });
const staff = routingHelpers({
  base: "",
  siteUrl: "https://kuyashfarm.com",
  screens: ALL_SCREENS.filter((screen) => !["/users", "/staff"].includes(screen)),
});

describe("a screen's address", () => {
  it("is under /admin on the site, as it always was", () => {
    expect(site.href("/")).toBe("/admin");
    expect(site.href("/orders")).toBe("/admin/orders");
    expect(site.href("/users?search=a%40b.ng")).toBe("/admin/users?search=a%40b.ng");
  });

  it("is at the root in an app", () => {
    expect(admin.href("/")).toBe("/");
    expect(admin.href("/orders")).toBe("/orders");
  });
});

describe("a public page", () => {
  it("is on the site's own host from an app, and relative on the site", () => {
    expect(admin.site("/blog/harvest")).toBe("https://kuyashfarm.com/blog/harvest");
    expect(site.site("/blog/harvest")).toBe("/blog/harvest");
  });
});

describe("the current screen", () => {
  it("is exact for the overview and by section otherwise", () => {
    expect(site.isCurrent("/admin", "/")).toBe(true);
    expect(site.isCurrent("/admin/orders/KF-1", "/")).toBe(false);
    expect(site.isCurrent("/admin/orders/KF-1", "/orders")).toBe(true);
    expect(admin.isCurrent("/orders/KF-1", "/orders")).toBe(true);
    expect(admin.isCurrent("/", "/")).toBe(true);
  });

  it("is nothing outside the back office on the site", () => {
    expect(site.isCurrent("/shop", "/")).toBe(false);
    expect(site.isCurrent("/administrator", "/")).toBe(false);
  });
});

describe("a link stored by the API", () => {
  it("names a screen with /admin, which each app opens as its own screen", () => {
    expect(screenOf("/admin/orders?search=KF-1")).toBe("/orders?search=KF-1");
    expect(screenOf("/admin")).toBe("/");
    expect(screenOf("/academy/registrations/R1")).toBeNull();
    expect(screenOf("/administrator")).toBeNull();

    expect(site.fromStored("/admin/inventory")).toBe("/admin/inventory");
    expect(admin.fromStored("/admin/orders?search=KF-1")).toBe("/orders?search=KF-1");
  });

  it("opens on the site when this app has no such screen, or it is a public page", () => {
    expect(staff.fromStored("/admin/users")).toBe("https://kuyashfarm.com/admin/users");
    expect(staff.fromStored("/admin/orders")).toBe("/orders");
    expect(admin.fromStored("/academy/registrations/R1")).toBe(
      "https://kuyashfarm.com/academy/registrations/R1",
    );
  });
});

describe("signing in", () => {
  it("uses the site's page, coming back to /admin on the site", () => {
    expect(site.signIn("http://localhost:3000/admin/orders")).toBe("/login?next=/admin");
  });

  it("goes to the site's host from an app, with the address to return to", () => {
    expect(admin.signIn("https://admin.kuyashfarm.com/orders")).toBe(
      "https://kuyashfarm.com/login?next=https%3A%2F%2Fadmin.kuyashfarm.com%2Forders",
    );
  });
});

describe("the menu in an app without some screens", () => {
  it("leaves those links out, and drops a group left empty", () => {
    const groups = navFor(() => true, staff.mounted);
    const labels = groups.flatMap((group) => group.items.map((item) => item.label));
    expect(labels).not.toContain("Users");
    expect(labels).not.toContain("Staff");
    expect(labels).toContain("Orders");

    const none = routingHelpers({ base: "", siteUrl: "", screens: ["/", "/orders"] });
    expect(navFor(() => true, none.mounted).map((group) => group.title)).toEqual(["Today"]);
  });
});
