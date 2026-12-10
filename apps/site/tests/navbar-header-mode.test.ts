import { describe, expect, it } from "vitest";

import { opensOnDarkHero } from "@/components/layout/Navbar";
import { BUILT_IN_PROJECTS, BUILT_IN_SERVICES } from "@kuyash/site-kit/lib/showcase";

/**
 * D-03 (design audit, 7 December 2026). The header is transparent with white
 * text only where the page opens on a dark photo. It used to decide by URL
 * prefix, so any wrong address under /services/ or /projects/ rendered the
 * cream 404 page under a white header (1.04:1), and /about, which opens on a
 * cream hero, lost its phone menu button. The owner hit it on
 * /services/fish-farming/00.
 */
describe("which pages get the transparent header", () => {
  it("is every real service and project page, the home page, the academy and the blog", () => {
    for (const { href } of [...BUILT_IN_SERVICES, ...BUILT_IN_PROJECTS]) {
      if (href === "/services/groundnut-oil-production") continue; // opens light
      expect(opensOnDarkHero(href), href).toBe(true);
    }
    for (const path of ["/", "/academy", "/blog"]) expect(opensOnDarkHero(path), path).toBe(true);
  });

  it("is never an address that does not exist, so a 404 is always readable", () => {
    for (const path of [
      "/services/fish-farming/00",
      "/services/not-a-service",
      "/projects/unknown",
      "/services/poultry/extra",
    ]) {
      expect(opensOnDarkHero(path), path).toBe(false);
    }
  });

  it("is not /about, which opens on a cream hero", () => {
    expect(opensOnDarkHero("/about")).toBe(false);
  });

  it("ignores a trailing slash", () => {
    expect(opensOnDarkHero("/services/poultry/")).toBe(true);
  });

  it("keeps the pages that open light solid", () => {
    for (const path of ["/contact", "/become-distributor", "/services/groundnut-oil-production", "/shop"]) {
      expect(opensOnDarkHero(path), path).toBe(false);
    }
  });
});
