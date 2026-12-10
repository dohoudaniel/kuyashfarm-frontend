import { describe, expect, it } from "vitest";

import { BUILT_IN_SERVICE_PAGES, builtInService } from "@kuyash/site-kit/data/services-builtin";
import { placeFor } from "@kuyash/site-kit/site-photos/registry";
import { BUILT_IN_SERVICES } from "@kuyash/site-kit/lib/showcase";

/**
 * The seven divisions' built-in pages (Phase 7 step 4, SP-5; spec 12): what a
 * service page shows where no record fills it. Today's copy, shortened, with
 * no figures and none of the audit's banned words (§6.8).
 */

const BANNED = /\b(premium|world-class|ecosystems?|thriving|cutting-edge|AI-powered)\b|\bIoT\b/i;

function copyOf(page: (typeof BUILT_IN_SERVICE_PAGES)[number]): string[] {
  return [
    page.title,
    page.summary,
    ...page.steps.flatMap((s) => [s.title, s.text]),
    ...page.items.flatMap((i) => [i.name, i.text]),
    ...page.faqs.flatMap((f) => [f.question, f.answer]),
  ];
}

describe("the built-in service pages", () => {
  it("are exactly the seven divisions in the menu", () => {
    expect(BUILT_IN_SERVICE_PAGES.map((p) => `/services/${p.slug}`).sort()).toEqual(
      BUILT_IN_SERVICES.map((s) => s.href).sort(),
    );
  });

  it.each(BUILT_IN_SERVICE_PAGES)("$slug has a title, a one-sentence summary, 3 to 5 steps and a FAQ", (page) => {
    expect(page.title.trim()).not.toBe("");
    expect(page.summary).toMatch(/^[^.!?]+[.!?]$/);
    expect(page.steps.length).toBeGreaterThanOrEqual(3);
    expect(page.steps.length).toBeLessThanOrEqual(5);
    for (const step of page.steps) expect(step.title.trim() && step.text.trim()).toBeTruthy();
    expect(page.faqs.length).toBeGreaterThanOrEqual(1);
    expect(page.items.length).toBeGreaterThanOrEqual(1);
  });

  it.each(BUILT_IN_SERVICE_PAGES)("$slug names photo places that exist", (page) => {
    for (const key of [page.photos.hero, ...page.items.map((i) => i.place)]) {
      expect(placeFor(key), key).toBeDefined();
      expect(placeFor(key)!.offPage, key).toBeFalsy();
    }
    if (page.meta.shareCard) expect(placeFor(page.meta.shareCard.place)).toBeDefined();
  });

  it.each(BUILT_IN_SERVICE_PAGES)("$slug has no figure and no banned word", (page) => {
    for (const text of copyOf(page)) {
      expect(text, text).not.toMatch(/\d/);
      expect(text, text).not.toMatch(BANNED);
    }
    for (const text of Object.values(page.meta).filter((v) => typeof v === "string")) {
      expect(text, text).not.toMatch(BANNED);
    }
  });

  it("sells from the default categories the owner checks", () => {
    const categories = Object.fromEntries(BUILT_IN_SERVICE_PAGES.map((p) => [p.slug, p.category]));
    expect(categories).toEqual({
      "crop-vegetable-production": "vegetables",
      poultry: "poultry",
      "fish-farming": "fishery",
      livestock: "dairy",
      "palm-oil-production": null,
      "groundnut-oil-production": null,
      "paper-crate-manufacturing": null,
    });
  });

  it("finds a page by slug, and nothing for a slug that is not built in", () => {
    expect(builtInService("poultry")?.title).toBe("Poultry");
    expect(builtInService("honey")).toBeUndefined();
  });
});
