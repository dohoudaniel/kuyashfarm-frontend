import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * No farm-wide figure is typed into a page (HN-5, audit D-02).
 *
 * The farm was "40-acre" in ten places and "56 hectares" in eight, with six
 * divisions in one place and seven in another. The farm's size, its divisions
 * and the like now come only from `lib/facts.ts`, which reads the facts staff
 * fill in and the division list itself. This fails on a literal number next to
 * "acre", "hectare", " ha" or "divisions" (and the old "enterprises" and
 * "businesses" counts) anywhere in `app/`, `components/` or `lib/`, including
 * a stat whose number and unit sit in two fields.
 */

const ROOT = process.cwd();

const PATTERNS: RegExp[] = [
  // "40-acre", "56 hectares", "56 ha", "6 Divisions", "7+ Enterprises"
  /\d[\d,.]*\+?\s*-?\s*(acres?|hectares?|ha|divisions?|enterprises|businesses)\b/i,
  // "Six divisions", "Seven businesses"
  /\b(two|three|four|five|six|seven|eight|nine|ten)\s+(divisions|enterprises|businesses)\b/i,
  // A stat split over two fields: { value: "56", label: "Hectares" }, { value: 40, suffix: " acres" }
  /\b(value|v)\s*:\s*["']?\d[\d,.]*\+?["']?\s*,\s*(label|suffix|l)\s*:\s*["']\s*(acres?|hectares?|ha|divisions?|enterprises|businesses)\b/i,
];

/** Files that may hold such figures: the facts module, and generated API types. */
// The module moved to site-kit in SA-8d; `lib/facts.ts` only re-exports it.
const EXEMPT_FILES = new Set(["../../packages/site-kit/lib/facts.ts", "../../packages/api/schema.d.ts"]);

/**
 * No exceptions since Phase 7 step 4 (SP-5): the service pages that held
 * division figures are one template now, showing only the stats staff enter.
 * Keep it empty; a figure about the farm belongs in `lib/facts.ts`.
 */
const ALLOWED: { file: string; fragment: string; why: string }[] = [];

/**
 * The one exception, for one folder: the words of the seven designed service
 * pages. The owner chose, on 25 December 2026, to publish Ejiro's text there
 * exactly as Ejiro wrote it, the "56 Hectares."
 * heading included. It covers the data files
 * only; the pages' markup, and every other file, stay under the rule. The last
 * test pins the folder and what the rule still catches beside it.
 */
const OWNER_APPROVED_COPY = "../../packages/site-kit/data/service-pages/";

const isOwnerApproved = (path: string) => path.startsWith(OWNER_APPROVED_COPY);

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sources(full);
    return /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

function offenders(): string[] {
  return ["app", "components", "lib", "../../packages/api", "../../packages/auth", "../../packages/theme", "../../packages/ui", "../../packages/site-kit", "../../packages/backoffice"]
    .flatMap((dir) => sources(join(ROOT, dir)))
    .map((file) => relative(ROOT, file).replaceAll("\\", "/"))
    .filter((file) => !EXEMPT_FILES.has(file) && !isOwnerApproved(file))
    .flatMap((file) =>
      readFileSync(join(ROOT, file), "utf8")
        .split("\n")
        .map((text, i) => ({ file, line: i + 1, text }))
        .filter(({ text }) => !/^\s*(\/\*|\*|\/\/)/.test(text))
        .filter(({ text }) => PATTERNS.some((pattern) => pattern.test(text)))
        .filter(({ file, text }) => !ALLOWED.some((a) => a.file === file && text.includes(a.fragment))),
    )
    .map(({ file, line, text }) => `${file}:${line}: ${text.trim()}`);
}

describe("farm-wide figures", () => {
  it("come only from lib/facts.ts", () => {
    expect(offenders()).toEqual([]);
  });

  it("the patterns catch the figures the audit found", () => {
    const caught = (text: string) => PATTERNS.some((pattern) => pattern.test(text));
    expect(caught("A working 40-acre farm in Nigeria")).toBe(true);
    expect(caught("56 hectares of integrated farmland")).toBe(true);
    expect(caught("Nasarawa State · 56 ha")).toBe(true);
    expect(caught("Six Divisions. One Ecosystem.")).toBe(true);
    expect(caught('{ value: "6", label: "Divisions" }')).toBe(true);
    expect(caught('{ value: 40, suffix: " acres", label: "Working Farm Campus" }')).toBe(true);
    expect(caught('{ v: "7+", l: "Enterprises" }')).toBe(true);
    // Not figures: a unit with no number, and Tailwind sizes.
    expect(caught("Every hectare at Kuyash")).toBe(false);
    expect(caught('className="w-56 shrink-0"')).toBe(false);
  });

  it("has no allowlist: the guard covers every page", () => {
    expect(ALLOWED).toEqual([]);
  });

  it("makes its one exception for the designed service pages' words and nothing near them", () => {
    expect(OWNER_APPROVED_COPY).toBe("../../packages/site-kit/data/service-pages/");
    const inFolder = readdirSync(join(ROOT, OWNER_APPROVED_COPY));
    // Data only: a component here would escape the rule.
    expect(inFolder.filter((name) => !name.endsWith(".ts"))).toEqual([]);
    // Still caught: the pages' markup, the template's own text and the rest of the data.
    for (const path of [
      "../../packages/site-kit/showcase/service/designs/Poultry.tsx",
      "../../packages/site-kit/showcase/service/ServiceTemplate.tsx",
      "../../packages/site-kit/data/services-builtin.ts",
      "../../packages/site-kit/data/service-pages.ts",
      "app/services/[slug]/page.tsx",
    ]) {
      expect(isOwnerApproved(path), path).toBe(false);
    }
  });
});
