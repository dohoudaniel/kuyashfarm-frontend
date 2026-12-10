import { describe, expect, it } from "vitest";

import { BUILT_IN_PROJECT_CONTENT, builtInProject } from "@kuyash/site-kit/data/projects-builtin";
import { placeFor } from "@kuyash/site-kit/site-photos/registry";
import { BUILT_IN_PROJECTS } from "@kuyash/site-kit/lib/showcase";

/**
 * The four projects' built-in content (SP-5, spec 12).
 *
 * A project page with no published record shows this. It is today's text cut
 * down to the template's blocks, in the audit's voice (§6.8): no invented
 * figures, no customer claims for a place that is not open, none of the
 * marketing words the audit lists.
 */

const BANNED = /premium|world-class|ecosystem|thriving|cutting-edge|\bIoT\b|AI-powered|trusted by|millions/i;

describe("the built-in projects", () => {
  it("cover exactly the built-in project pages, in their order", () => {
    expect(BUILT_IN_PROJECT_CONTENT.map((p) => `/projects/${p.slug}`)).toEqual(
      BUILT_IN_PROJECTS.map((link) => link.href),
    );
  });

  it.each(BUILT_IN_PROJECT_CONTENT.map((p) => [p.slug, p] as const))(
    "%s has a title, a one-sentence summary, 3 to 5 steps, why it matters and a question",
    (_slug, project) => {
      expect(project.title).toMatch(/^[A-Z][a-z]/);
      // Sentence case: only the first word capitalised.
      expect(project.title.slice(1)).toBe(project.title.slice(1).toLowerCase());
      expect(project.summary.trim()).toMatch(/^[^.]+\.$/);
      expect(project.whatItIs.length).toBeGreaterThan(0);
      expect(project.steps.length).toBeGreaterThanOrEqual(3);
      expect(project.steps.length).toBeLessThanOrEqual(5);
      for (const step of project.steps) {
        expect(step.title.trim()).not.toBe("");
        expect(step.text.trim()).not.toBe("");
      }
      expect(project.whyItMatters.length).toBeGreaterThan(0);
      expect(project.faqs.length).toBeGreaterThan(0);
      expect(project.target).toBe("");
    },
  );

  it("start at the statuses the owner is asked to confirm", () => {
    expect(Object.fromEntries(BUILT_IN_PROJECT_CONTENT.map((p) => [p.slug, p.status]))).toEqual({
      "palm-oil-refinery": "PLANNING",
      "water-factory": "BUILDING",
      "soap-tissue-factory": "PLANNING",
      "slaughter-house": "DESIGN",
    });
  });

  it("carry no figure, no customer claim and none of the banned words", () => {
    for (const project of BUILT_IN_PROJECT_CONTENT) {
      // Photo place keys are addresses, not words on the page.
      const text = JSON.stringify({ ...project, photos: undefined });
      expect(text, project.slug).not.toMatch(/\d/);
      expect(text, project.slug).not.toMatch(BANNED);
    }
  });

  it("show photographs from places that exist, with alt text that describes the photograph", () => {
    for (const project of BUILT_IN_PROJECT_CONTENT) {
      const { hero, shareCard, whatItIs } = project.photos;
      for (const key of [hero, shareCard, whatItIs].filter(Boolean) as string[]) {
        const place = placeFor(key);
        expect(place, key).toBeDefined();
        expect(place!.offPage, key).toBeFalsy();
        expect(place!.alt, key).not.toBe("");
        // Not the section's wish ("Palm Oil Refinery", "Kuyash water facility").
        expect(place!.alt, key).not.toMatch(/kuyash|refinery|factory|slaughter/i);
      }
    }
  });

  it("keep each page's share card description and title", () => {
    for (const project of BUILT_IN_PROJECT_CONTENT) {
      expect(project.meta.title).toBeTruthy();
      expect(project.meta.description).toBeTruthy();
      expect(project.meta.ogDescription).toBeTruthy();
      expect(project.meta.twitterDescription).toBeTruthy();
    }
  });

  it("are found by slug", () => {
    expect(builtInProject("water-factory")?.title).toBe("Water factory");
    expect(builtInProject("honey")).toBeUndefined();
  });
});
