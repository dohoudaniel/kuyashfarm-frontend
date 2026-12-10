import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Control borders (Phase 7, DS-4; `product-docs/09_DESIGN_SYSTEM_SPEC.md`).
 *
 * A text field's border is how a sighted user finds it, so it needs 3:1
 * against the page (WCAG 1.4.11). gray-200, gray-300 and edge measured 1.19
 * to 1.47. Every raw `<input>`, `<select>` and `<textarea>` in pages and
 * components rests on `border-control` (or `border-control-on-dark` on ink
 * and dark2). Error, focus and hover borders are free to differ.
 *
 * Checkboxes, radios, file pickers and hidden inputs are not text fields and
 * are skipped. A control styled through a shared class string (`FIELD`,
 * `INPUT`, `fieldClass`) is checked through that string.
 *
 * The design system's own fields (`packages/ui/Field.tsx`) are checked
 * too, through `controlClasses`.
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
  for (const dir of ["app", "components", "../../packages/ui", "../../packages/site-kit", "../../packages/backoffice"]) walk(join(ROOT, dir));
  return out
    .map((path) => relative(ROOT, path))
    .map((path) => ({ path, text: readFileSync(join(ROOT, path), "utf8") }));
}

/** The whole opening tag from `start`, braces balanced. */
function openingTag(text: string, start: number): string {
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === ">" && depth === 0) return text.slice(start, i + 1);
  }
  return text.slice(start);
}

// The contact form's honeypot is off-screen and out of the tab order on purpose.
const NOT_A_FIELD = /type="(checkbox|radio|file|hidden|range|color)"|className="(sr-only|hidden)"|tabIndex=\{-1\}/;

/** A shared class string or helper the tag names, e.g. `{FIELD}`, `fieldClass("x")` or `controlClasses({...})`. */
function sharedClasses(tag: string, text: string): string {
  const names = [...tag.matchAll(/\b([A-Za-z_][A-Za-z0-9_]*)(?=[()}`\s]|\()/g)].map((m) => m[1]!);
  let found = "";
  for (const name of new Set(names)) {
    const def = text.match(new RegExp(`const ${name}\\s*=\\s*([\\s\\S]*?);\\n`));
    if (def) found += ` ${def[1]}`;
    // Only a class helper (`controlClasses`), not every function the tag names.
    const fn = !/class/i.test(name) ? null : text.match(new RegExp(`function ${name}\\s*\\(([\\s\\S]*?)\\n}\\n`));
    if (fn) found += ` ${fn[1]}`;
  }
  return found;
}

function controls(): { where: string; classes: string }[] {
  const out: { where: string; classes: string }[] = [];
  for (const { path, text } of sourceFiles()) {
    // Not after a backtick: that is a tag named in a comment.
    for (const match of text.matchAll(/(?:^|[^`])(<(?:input|select|textarea)\b)/gm)) {
      const start = match.index! + match[0].length - match[1]!.length;
      const tag = openingTag(text, start);
      if (NOT_A_FIELD.test(tag)) continue;
      const line = text.slice(0, start).split("\n").length;
      out.push({ where: `${path}:${line}`, classes: tag + sharedClasses(tag, text) });
    }
  }
  return out;
}

describe("control borders", () => {
  // Pinned to controls that must always be found, rather than a count: the
  // back office's redesign (BO-3 to BO-5) moved many raw fields onto the
  // shared Input, which the guard checks once, through `controlClasses`.
  it("finds the raw controls it is meant to check", () => {
    const where = controls().map((control) => control.where);
    const fieldControls = where.filter((path) => path.startsWith("../../packages/ui/Field.tsx:"));
    expect(fieldControls).toHaveLength(3);
    expect(where.some((path) => path.startsWith("app/contact/"))).toBe(true);
    expect(where.length).toBeGreaterThan(20);
  });

  it("rests every raw text field on border-control", () => {
    const missing = controls()
      .filter(({ classes }) => !/\bborder-control(-on-dark)?\b/.test(classes))
      .map(({ where }) => where);
    expect(missing).toEqual([]);
  });

  it("never rests one on a border too faint to see", () => {
    const faint = controls()
      .filter(({ classes }) =>
        /(?:^|[\s"'`{])border-(gray-[1-4]00|edge|border|brand-border|white\/(5|10|15|20))(?![\w/-])/.test(classes),
      )
      .map(({ where }) => where);
    expect(faint).toEqual([]);
  });
});
