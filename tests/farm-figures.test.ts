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
const EXEMPT_FILES = new Set(["lib/facts.ts", "lib/api/schema.d.ts"]);

/**
 * Service-specific figures left for step 4's service template, which rebuilds
 * these pages from the API (spec 11, "Not in this step"). Each entry is a file
 * and a fragment of the line. They are about one division, not the farm; when
 * step 4 replaces a page, its entries go.
 */
const ALLOWED: { file: string; fragment: string; why: string }[] = [
  { file: "lib/data/services.ts", fragment: '"500+", label: "Hectares Under Cultivation"', why: "a service page's own stat (step 4)" },
  { file: "lib/data/services.ts", fragment: '"1,000+", label: "Hectares Under Cultivation"', why: "palm plantation stat (step 4)" },
];

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sources(full);
    return /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

function offenders(): string[] {
  return ["app", "components", "lib"]
    .flatMap((dir) => sources(join(ROOT, dir)))
    .map((file) => relative(ROOT, file).replaceAll("\\", "/"))
    .filter((file) => !EXEMPT_FILES.has(file))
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

  it("every allowlist entry still matches a line, so stale entries are removed", () => {
    for (const { file, fragment } of ALLOWED) {
      expect(readFileSync(join(ROOT, file), "utf8"), file).toContain(fragment);
    }
  });
});
