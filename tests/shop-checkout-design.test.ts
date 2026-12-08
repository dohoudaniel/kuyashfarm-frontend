import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The cart, checkout, confirmation and receipt use the design system's
 * tokens (Phase 7 step 2, SH-7 to SH-9; audit D-14, "two visual languages").
 *
 * Before, they were grey Tailwind with `rounded-lg` buttons and the default
 * type scale. This fails if those come back in the files rebuilt in this
 * step, and if "basket" reappears in their copy (the word is "cart").
 */

const ROOT = process.cwd();
const DIRS = ["components/cart", "app/checkout", "app/orders/[orderNumber]/receipt"];

function files(): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.tsx$/.test(entry)) out.push(path);
    }
  };
  for (const dir of DIRS) walk(join(ROOT, dir));
  return out;
}

/** The source without comments, so the history they explain is allowed. */
function code(path: string): string {
  return readFileSync(path, "utf8")
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
}

function offenders(pattern: RegExp): string[] {
  return files().flatMap((path) => {
    const hits = code(path).match(new RegExp(pattern, "g"));
    return hits ? [`${relative(ROOT, path)}: ${[...new Set(hits)].join(", ")}`] : [];
  });
}

describe("cart, checkout, confirmation and receipt design", () => {
  it("covers the files it means to", () => {
    expect(files().length).toBeGreaterThanOrEqual(8);
  });

  it("uses no raw grey, green, red, amber or blue shades", () => {
    expect(offenders(/\b(?:text|bg|border)-(?:gray|green|red|amber|blue)-\d{2,3}\b/)).toEqual([]);
  });

  it("uses the type scale tokens, not Tailwind's default sizes", () => {
    expect(offenders(/\btext-(?:xs|sm|lg|xl|2xl|3xl|4xl)\b/)).toEqual([]);
  });

  it("uses the radius tokens", () => {
    expect(offenders(/\brounded-(?:lg|xl|2xl)\b/)).toEqual([]);
  });

  it("calls it a cart", () => {
    // The lucide icon's name is not copy.
    const hits = files().filter((path) => /basket/i.test(code(path).replace(/ShoppingBasket/g, "")));
    expect(hits.map((path) => relative(ROOT, path))).toEqual([]);
  });
});
