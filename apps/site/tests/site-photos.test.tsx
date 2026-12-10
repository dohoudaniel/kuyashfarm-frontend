import { existsSync } from "node:fs";
import { join } from "node:path";

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SitePhoto } from "@kuyash/site-kit/site-photos/SitePhoto";
import { SitePhotosProvider } from "@kuyash/site-kit/site-photos/SitePhotosContext";
import { sitePhotosSource } from "@kuyash/site-kit/site-photos/fetch";
import { PLACES, SLOT_KEY, placesByPage, resolvePhoto } from "@kuyash/site-kit/site-photos/registry";

/**
 * Site photographs (CMS-8). Every place on the public pages that shows a
 * photograph is listed in `lib/site-photos/places/`. Staff choose a library
 * photograph for a place; a place with no choice, an API failure, or
 * SITE_PHOTOS_SOURCE=builtin shows the built-in file.
 */

const CHOSEN = {
  "site.share-card": {
    url: "https://abcd.supabase.co/storage/v1/object/public/site-media/site/a.webp",
    alt: "Cattle at a water trough",
    width: 1600,
    height: 900,
  },
};

describe("the place registry", () => {
  it("names every place like page.section, once", () => {
    const keys = PLACES.map((p) => p.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) {
      expect(key, key).toMatch(SLOT_KEY);
      expect(key.length).toBeLessThanOrEqual(120);
    }
  });

  it("points every place at a built-in file that exists, with a page and a label", () => {
    for (const place of PLACES) {
      expect(place.src, place.key).toMatch(/^\/images\//);
      expect(existsSync(join(process.cwd(), "public", place.src)), place.src).toBe(true);
      expect(place.page.trim(), place.key).not.toBe("");
      expect(place.label.trim(), place.key).not.toBe("");
    }
  });

  it("groups places by page for the back office, leaving out places no page shows", () => {
    const listed = placesByPage().flatMap((g) => g.places);
    expect(listed).toHaveLength(PLACES.filter((p) => !p.offPage).length);
    expect(listed.some((p) => p.offPage)).toBe(false);
  });
});

describe("what a place shows", () => {
  it("is the chosen photograph, with its alt text", () => {
    expect(resolvePhoto(CHOSEN, "site.share-card")).toEqual({
      src: CHOSEN["site.share-card"].url,
      alt: "Cattle at a water trough",
      chosen: true,
    });
  });

  it("is the built-in file when nothing is chosen or the API sent nothing", () => {
    for (const chosen of [{}, null, undefined]) {
      const photo = resolvePhoto(chosen, "site.share-card");
      expect(photo.src).toBe("/images/stock/maize-seedlings.webp");
      expect(photo.chosen).toBe(false);
    }
  });

  it("fails loudly in development for a place that is not listed", () => {
    expect(() => resolvePhoto({}, "nowhere.at-all")).toThrow(/Unknown photograph place/);
  });
});

describe("SITE_PHOTOS_SOURCE", () => {
  it("is the API unless set to builtin", () => {
    expect(sitePhotosSource(undefined)).toBe("api");
    expect(sitePhotosSource("")).toBe("api");
    expect(sitePhotosSource("api")).toBe("api");
    expect(sitePhotosSource(" Builtin ")).toBe("builtin");
  });
});

describe("<SitePhoto>", () => {
  it("shows the chosen photograph", () => {
    render(
      <SitePhotosProvider photos={CHOSEN}>
        <SitePhoto place="site.share-card" width={160} height={90} />
      </SitePhotosProvider>,
    );
    const img = screen.getByRole("img", { name: "Cattle at a water trough" });
    expect(img.getAttribute("src")).toContain(encodeURIComponent("site-media/site/a.webp"));
  });

  it("shows the built-in file without a provider", () => {
    render(<SitePhoto place="site.share-card" width={160} height={90} />);
    expect(screen.getByRole("img").getAttribute("src")).toContain("maize-seedlings");
  });

  it("keeps a decorative place silent, and lets a record's own image win", () => {
    const { container } = render(
      <SitePhotosProvider photos={CHOSEN}>
        <SitePhoto place="site.share-card" decorative override="/images/stock/crop-rows.webp" width={160} height={90} />
      </SitePhotosProvider>,
    );
    const img = container.querySelector("img")!;
    expect(img.getAttribute("alt")).toBe("");
    expect(img.getAttribute("src")).toContain("crop-rows");
  });
});
