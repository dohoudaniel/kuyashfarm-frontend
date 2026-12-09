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

/** Source without comments. */
function code(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:\\])\/\/.*$/gm, "$1");
}

const BACK_OFFICE = files(["app/admin", "components/admin"]).map((path) => ({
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
});
