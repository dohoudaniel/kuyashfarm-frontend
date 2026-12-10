import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guards for the back office's redesign (Phase 7 step 6, BO-7;
 * `product-docs/14_BACK_OFFICE_SPEC.md`).
 *
 * 1. No browser pop-ups. `confirm()`, `alert()` and `prompt()` cannot be
 *    styled, read the page's origin aloud instead of its name, and are
 *    suppressed by some browsers after the first (audit D-18). ConfirmDialog
 *    replaces them.
 * 2. No Tailwind grey or raw colour utilities. The back office used to
 *    speak a second visual language of `gray-*` and `green-*` (audit D-14);
 *    the tokens are the only colours now, and since PT-1
 *    (`product-docs/16_FINDINGS_SPEC.md`) the guard covers the whole site.
 *
 * The type floor, no monospace and control borders already cover `app/` and
 * `components/` in their own guards.
 */

const ROOT = join(__dirname, "..");

function files(dirs: string[]): string[] {
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(tsx?|jsx?)$/.test(entry)) found.push(path);
    }
  };
  for (const dir of dirs) walk(join(ROOT, dir));
  return found;
}

/** Source without comments, so a comment about `confirm()` is not a call. */
export function code(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:\\])\/\/.*$/gm, "$1");
}

/** Calls of the browser's pop-ups, bare or on `window`; not a function of that name being declared. */
const POP_UP = /(?:\bwindow\.|(?<![\w.$]))(?:confirm|alert|prompt)\s*\(/g;

export function popUps(source: string): string[] {
  return Array.from(code(source).matchAll(POP_UP), (match) => {
    const before = code(source).slice(Math.max(0, match.index - 9), match.index);
    return /function\s*$/.test(before) ? null : match[0];
  }).filter((call): call is string => call !== null);
}

const RAW_COLOUR =
  /\b(?:bg|text|border|ring|divide|from|to|via|fill|stroke|outline|placeholder|decoration|accent|caret)-(?:gray|slate|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/g;

export function rawColours(source: string): string[] {
  return Array.from(code(source).matchAll(RAW_COLOUR), (match) => match[0]);
}

describe("the guards themselves", () => {
  it("find a pop-up, bare or on window, and ignore a function named confirm and comments", () => {
    expect(popUps('if (!confirm("Delete?")) return;')).toEqual(["confirm("]);
    expect(popUps("window.alert(message);")).toEqual(["window.alert("]);
    expect(popUps("const name = prompt ('Name');")).toEqual(["prompt ("]);
    expect(popUps("async function confirm(event) {}")).toEqual([]);
    expect(popUps("dialog.confirm(); onConfirm();")).toEqual([]);
    expect(popUps("// it used window.confirm() before\n/* alert() */")).toEqual([]);
  });

  it("find grey and raw colour utilities, and leave the tokens alone", () => {
    expect(rawColours('className="text-gray-500 bg-green-50 hover:border-red-200"')).toEqual([
      "text-gray-500",
      "bg-green-50",
      "border-red-200",
    ]);
    expect(rawColours('className="text-ink bg-tone-success-bg border-border text-label bg-canvas"')).toEqual([]);
  });
});

describe("no browser pop-ups (BO-7)", () => {
  it("in app/ or components/", () => {
    const found = files(["app", "components", "../../packages/ui", "../../packages/site-kit", "../../packages/backoffice"]).flatMap((path) =>
      popUps(readFileSync(path, "utf8")).map((call) => `${relative(ROOT, path)}: ${call}`),
    );
    expect(found).toEqual([]);
  });
});

describe("only tokens for colour (BO-7, PT-1)", () => {
  // Began with the back office (app/admin, app/driver, components/admin and
  // components/notifications); covers the whole site since PR A of
  // product-docs/16_FINDINGS_SPEC.md (PT-1 to PT-8).
  it("in app/ and components/", () => {
    const found = files(["app", "components", "../../packages/ui", "../../packages/site-kit", "../../packages/backoffice"]).flatMap((path) =>
      rawColours(readFileSync(path, "utf8")).map((utility) => `${relative(ROOT, path)}: ${utility}`),
    );
    expect(found).toEqual([]);
  });
});
