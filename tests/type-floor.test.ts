import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The type floor (Phase 7, DS-2; `product-docs/09_DESIGN_SYSTEM_SPEC.md`).
 *
 * Nothing on the site is smaller than 12 px, admin included. The smallest
 * size is the `text-caption` token. This reads the source and fails on any
 * arbitrary Tailwind size under 12 px (`text-[10px]`, `text-[0.7rem]`) and on
 * any inline `fontSize` or `clamp()` whose value or minimum is under 12 px.
 */

const ROOT = process.cwd();
const FLOOR_PX = 12;
const REM_PX = 16;

/**
 * `components/ui/` is excluded while DS-5 rebuilds it in parallel; remove
 * this exclusion once DS-5 merges. `SectionLabel` is not part of DS-5 and is
 * checked now.
 */
function excluded(path: string): boolean {
  return path.startsWith("components/ui/") && path !== "components/ui/SectionLabel.tsx";
}

function sourceFiles(): { path: string; text: string }[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(tsx?|css)$/.test(entry)) out.push(path);
    }
  };
  for (const dir of ["app", "components"]) walk(join(ROOT, dir));
  return out
    .map((path) => relative(ROOT, path))
    .filter((path) => !excluded(path))
    .map((path) => ({ path, text: readFileSync(join(ROOT, path), "utf8") }));
}

function toPx(value: string, unit: string): number {
  const n = Number.parseFloat(value);
  return unit === "px" || unit === "" ? n : n * REM_PX;
}

const FILES = sourceFiles();

function offenders(pattern: RegExp): string[] {
  const found: string[] = [];
  for (const { path, text } of FILES) {
    for (const match of text.matchAll(pattern)) {
      // Group 1 is the number, group 2 the unit (empty for a bare number).
      const value = match[1]!;
      const unit = match[2] ?? "";
      if (toPx(value, unit) < FLOOR_PX) {
        const line = text.slice(0, match.index).split("\n").length;
        found.push(`${path}:${line} ${match[0]}`);
      }
    }
  }
  return found;
}

describe("type floor: nothing under 12 px", () => {
  it("has no arbitrary Tailwind text size under 12 px", () => {
    expect(offenders(/text-\[(\d*\.?\d+)(px|rem|em)\]/g)).toEqual([]);
  });

  it("has no inline font size under 12 px", () => {
    expect(
      offenders(/fontSize:\s*["'`](\d*\.?\d+)(px|rem|em)["'`]/g),
    ).toEqual([]);
    // A bare number in a style object is pixels.
    expect(offenders(/fontSize:\s*(\d*\.?\d+)()\s*[,}]/g)).toEqual([]);
  });

  it("has no clamp() whose minimum is under 12 px", () => {
    expect(offenders(/clamp\(\s*(\d*\.?\d+)(px|rem|em)\s*,/g)).toEqual([]);
  });
});
