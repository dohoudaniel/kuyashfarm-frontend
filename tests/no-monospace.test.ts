import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Eyebrows without monospace (Phase 7, DS-3; `product-docs/09_DESIGN_SYSTEM_SPEC.md`).
 *
 * The design system has no monospace font. The small labels above headings
 * use the `eyebrow` utility (Inter), which `SectionLabel` renders. The one
 * exception is text that is a code: an order number, a registration or
 * payment reference, a secret to copy. Those use the named `font-code`
 * utility in `app/globals.css`, never `font-mono`.
 */

const ROOT = process.cwd();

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
      else if (/\.tsx?$/.test(entry)) out.push(path);
    }
  };
  for (const dir of ["app", "components"]) walk(join(ROOT, dir));
  return out
    .map((path) => relative(ROOT, path))
    .filter((path) => !excluded(path))
    .map((path) => ({ path, text: readFileSync(join(ROOT, path), "utf8") }));
}

function lines(pattern: RegExp): string[] {
  const found: string[] = [];
  for (const { path, text } of sourceFiles()) {
    text.split("\n").forEach((line, i) => {
      if (pattern.test(line)) found.push(`${path}:${i + 1}`);
    });
  }
  return found;
}

describe("no monospace", () => {
  it("has no font-mono in app/ or components/", () => {
    expect(lines(/\bfont-mono\b/)).toEqual([]);
  });

  it("has no inline monospace font family", () => {
    expect(lines(/fontFamily:[^,}]*mono/i)).toEqual([]);
  });

  it("defines font-code as a real monospace stack", () => {
    const css = readFileSync(join(ROOT, "app", "globals.css"), "utf8");
    const rule = css.match(/@utility font-code\s*\{([^}]*)\}/);
    expect(rule, "app/globals.css defines @utility font-code").not.toBeNull();
    const body = rule![1]!;
    expect(body).toMatch(/font-family:[^;]*\bmonospace\b/);
    // Family only: the size comes from the size class beside it, so a code
    // keeps the size of the text around it, and the type floor guard
    // (tests/type-floor.test.ts) keeps that size at 12 px or more.
    expect(body).not.toMatch(/font-size/);
  });
});
