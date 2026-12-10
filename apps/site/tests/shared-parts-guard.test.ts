import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The back office uses the shared parts, not hand-made copies (BF-4,
 * `product-docs/16_FINDINGS_SPEC.md`). Each check names the part to use.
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

/** Source without comments; each becomes spaces, so line numbers hold. */
function code(source: string): string {
  const blank = (text: string) => text.replace(/[^\n]/g, " ");
  return source
    .replace(/\/\*[\s\S]*?\*\//g, blank)
    .replace(/(^|[^:\\])(\/\/.*)$/gm, (_, before: string, comment: string) => before + blank(comment));
}

const BACK_OFFICE = files(["app/admin", "../../packages/backoffice"]).map((path) => ({
  path: relative(ROOT, path),
  source: code(readFileSync(path, "utf8")),
}));

/** Files whose source matches `pattern`. */
function offenders(pattern: RegExp): string[] {
  return BACK_OFFICE.filter(({ source }) => pattern.test(source)).map(({ path }) => path);
}

describe("the back office uses the shared parts (BF-4)", () => {
  it("draws a danger outline with Button variant=\"danger-outline\", not by hand", () => {
    // A danger border on white: the two hand-made ones were on users and applications.
    expect(offenders(/border-tone-danger[^"`]*bg-white|bg-white[^"`]*border-tone-danger/)).toEqual([]);
  });

  it("draws an icon-only button with IconButton, not by hand", () => {
    // A <button>, <Button>, <a> or <Link> whose only child is an icon.
    const iconOnly =
      /<(button|Button|Link|a)\b(?:[^<>]|=>|\{[^{}]*\})*?>\s*(?:\{[^{}]*\}\s*)?<[A-Z]\w*\b[^<>]*?\/>\s*<\/\1>/g;
    const found = BACK_OFFICE.flatMap(({ path, source }) =>
      Array.from(source.matchAll(iconOnly), (match) => `${path}:${source.slice(0, match.index).split("\n").length}`),
    );
    expect(found).toEqual([]);
  });

  it("takes a file with FileInput, not a hand-made file input", () => {
    expect(offenders(/type=["{]["`]?file\b/)).toEqual([]);
  });
});

describe("Tabs live in the shared UI package, packages/ui (BF-4)", () => {
  it("is imported from @kuyash/ui everywhere, and the old file is gone", () => {
    const everywhere = files(["app", "components", "../../packages/ui", "../../packages/site-kit", "../../packages/backoffice"]).map((path) => readFileSync(path, "utf8"));
    expect(everywhere.filter((source) => /from ["']@\/components\/account\/Tabs["']/.test(source))).toEqual([]);
    expect(() => statSync(join(ROOT, "components/account/Tabs.tsx"))).toThrow();
  });
});
