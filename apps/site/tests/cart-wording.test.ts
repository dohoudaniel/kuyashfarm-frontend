import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * One word for it: "cart" (Phase 7 step 2, SH-12; `product-docs/10_SHOP_SPEC.md`).
 *
 * The site said "basket" 41 times and "cart" 42 times, sometimes both on one
 * screen. The owner chose "cart". This guard fails on "basket" in anything a
 * visitor can read or hear: string literals (labels, `aria-label`, toasts,
 * metadata) and JSX text. Comments and identifiers are not checked; code may
 * still say `mergeGuestBasket`, and the icon import `ShoppingBasket` is a
 * picture, not a word.
 */

const ROOT = process.cwd();

function sourceFiles(): { path: string; text: string }[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.tsx?$/.test(entry)) out.push(path);
    }
  };
  for (const dir of ["app", "components", "lib", "../../packages/api", "../../packages/auth", "../../packages/theme", "../../packages/ui", "../../packages/site-kit", "../../packages/backoffice"]) walk(join(ROOT, dir));
  return out
    .filter((path) => !path.endsWith("schema.d.ts"))
    .map((path) => relative(ROOT, path))
    .map((path) => ({ path, text: readFileSync(join(ROOT, path), "utf8") }));
}

/** The source with comments blanked out, keeping line numbers. */
function withoutComments(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, " "))
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, (block) => block.replace(/[^\n]/g, " "))
    .replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

/**
 * Quoted strings, JSX text after a tag, and a line of bare JSX text (no code
 * characters at all: comments are already gone) that say "basket".
 */
const VISIBLE = [
  /"[^"\n]*basket[^"\n]*"/i,
  /'[^'\n]*basket[^'\n]*'/i,
  /`[^`]*basket[^`]*`/i,
  />[^<>{}]*\bbasket[^<>{}]*(<|\{|$)/i,
  /^\s*[^=(){};<>"'`/*]*\bbasket\b[^=(){};<>"'`]*$/i,
];

function offenders(): string[] {
  const found: string[] = [];
  for (const { path, text } of sourceFiles()) {
    withoutComments(text)
      .split("\n")
      .forEach((line, i) => {
        if (VISIBLE.some((pattern) => pattern.test(line))) found.push(`${path}:${i + 1}: ${line.trim()}`);
      });
  }
  return found;
}

describe("the word is cart", () => {
  it('nothing a visitor reads or hears says "basket"', () => {
    expect(offenders()).toEqual([]);
  });

  it("the guard catches a label, a JSX text and a template", () => {
    const sample = ['<button aria-label="Add to basket">', "<p>Your basket is empty</p>", "`${n} in your basket`", "          All items added to your basket."];
    for (const line of sample) expect(VISIBLE.some((pattern) => pattern.test(line)), line).toBe(true);
    expect(VISIBLE.some((pattern) => pattern.test("import { ShoppingBasket } from \"lucide-react\";"))).toBe(false);
  });
});
