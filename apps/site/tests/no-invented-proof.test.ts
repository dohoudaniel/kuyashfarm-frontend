import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * No invented proof on the public site.
 *
 * The audits of 7 December 2026 (DESIGN_UX D-01, TECH_SEO F2 and F3) found
 * testimonials from named people with stock portraits, a list of "partners"
 * the farm has no agreement with, programme ratings and enrolment counts, and
 * graduate totals for an academy that has run no cohort. The owner's
 * instruction was to remove what is untrue; the true facts come from the owner
 * later, through the API.
 *
 * Like `no-fake-flows.test.ts`, this reads the source tree: the failure is the
 * text or the constant existing, which a rendered snapshot of one page would
 * miss on every other page that imports it.
 */

const ROOT = process.cwd();
const SOURCE_DIRS = ["app", "components", "lib", "../../packages/api", "../../packages/auth", "../../packages/theme", "../../packages/ui", "../../packages/site-kit", "../../packages/backoffice"];
const GENERATED = new Set(["../../packages/api/schema.d.ts"]);

function sourceFiles(): { path: string; text: string }[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(tsx?|mjs)$/.test(entry)) out.push(path);
    }
  };
  for (const dir of SOURCE_DIRS) walk(join(ROOT, dir));
  return out
    .map((path) => ({ path: relative(ROOT, path), text: readFileSync(path, "utf8") }))
    .filter(({ path }) => !GENERATED.has(path));
}

function offenders(pattern: RegExp): string[] {
  return sourceFiles()
    .filter(({ text }) => pattern.test(text))
    .map(({ path }) => path);
}

describe("no invented proof", () => {
  it("shows no invented testimonials: only published ones from the API (D-01, BE #91)", () => {
    // The section exists since 16 December 2026 (owner), but only as a reader:
    // the page passes it what `/academy/testimonials/` returns, which staff
    // publish with the graduate's consent. It holds no quotes of its own.
    const section = join(ROOT, "app", "academy", "sections", "AcademyTestimonials.tsx");
    if (existsSync(section)) {
      const text = readFileSync(section, "utf8");
      expect(text).toMatch(/import type \{[^}]*\bTestimonial\b[^}]*\} from "@kuyash\/api\/academy"/);
      expect(text).not.toMatch(/quote:\s*["'`]/);
    }
    // "Adaeze Okonkwo" survives as a form placeholder ("e.g. Adaeze Okonkwo"),
    // which claims nothing; her testimonial's byline does.
    expect(offenders(/\bTESTIMONIALS\b|Poultry Farmer, Ogun State|Emeka Nwachukwu|Fatima Bello/)).toEqual([]);
  });

  it("lists no partners or accreditation bodies the farm has no agreement with (F2)", () => {
    expect(existsSync(join(ROOT, "app", "academy", "sections", "AcademyPartners.tsx"))).toBe(false);
    expect(offenders(/\bACADEMY_PARTNERS\b|Trusted partners/)).toEqual([]);
  });

  it("shows no programme ratings, reviews, enrolments or employment rates (D-01)", () => {
    // The API has no ratings or reviews (03_API_CONTRACT.md), and no cohort
    // has run, so there is nobody to have enrolled or been employed.
    expect(
      offenders(/\.rating\b|\breviewCount\b|\benrolledCount\b|\bemploymentRate\b|\bCATALOG_STATS\b|% employed/),
    ).toEqual([]);
  });

  it("claims no trained people, graduates or alumni: no cohort has run (F2)", () => {
    // `lib/data/academy.ts` records it: the database holds zero
    // registrations. Farm size and staff numbers are the owner's to confirm
    // and are not tested here.
    expect(
      offenders(/1,200\+|\b500\+ (graduates|farmers)|graduates across Nigeria|\d+% employment rate|label: "Trained"/),
    ).toEqual([]);
  });
});
