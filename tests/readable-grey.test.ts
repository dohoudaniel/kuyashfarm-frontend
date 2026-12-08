import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Readable text is not light grey (Phase 7, DS-4; `product-docs/09_DESIGN_SYSTEM_SPEC.md`).
 *
 * `text-gray-400` measures 2.60 on white. Text people read uses `text-body`
 * (6.33) instead. Decoration may stay light: an icon component, an element
 * marked `aria-hidden`, or a lone separator such as "·".
 *
 * `components/ui/` is excluded while DS-5 rebuilds it in parallel; remove
 * this exclusion once DS-5 merges.
 */

const ROOT = process.cwd();

function sourceFiles(): { path: string; text: string }[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.tsx$/.test(entry)) out.push(path);
    }
  };
  for (const dir of ["app", "components"]) walk(join(ROOT, dir));
  return out
    .map((path) => relative(ROOT, path))
    .filter((path) => !path.startsWith("components/ui/"))
    .map((path) => ({ path, text: readFileSync(join(ROOT, path), "utf8") }));
}

const LIGHT_GREY = /\btext-(gray|slate|neutral|zinc|stone)-(50|100|200|300|400)\b/;
const ICON = /<[A-Z][A-Za-z]*\b[^>]*\btext-(gray|slate|neutral|zinc|stone)-\d+/;
const SEPARATOR = /text-(gray|slate|neutral|zinc|stone)-\d+[^>]*>\s*[·•|/–—]\s*</;

describe("readable grey", () => {
  it("uses no light grey for text people read", () => {
    const found: string[] = [];
    for (const { path, text } of sourceFiles()) {
      text.split("\n").forEach((line, i) => {
        if (!LIGHT_GREY.test(line)) return;
        // Hover and placeholder states are not resting text.
        const resting = line.replace(/\b(hover|placeholder|group-hover|disabled):text-\S+/g, "");
        if (!LIGHT_GREY.test(resting)) return;
        if (ICON.test(resting) || SEPARATOR.test(resting) || /aria-hidden/.test(resting)) return;
        found.push(`${path}:${i + 1}`);
      });
    }
    expect(found).toEqual([]);
  });
});
