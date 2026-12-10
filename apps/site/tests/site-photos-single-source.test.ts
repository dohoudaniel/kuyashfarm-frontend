import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Every photograph on the public pages is a place staff can change (CMS-8).
 *
 * A path typed straight into a page is a photograph the back office cannot
 * reach: fine on the day, invisible the day staff wonder why their choice
 * does not show. New photographs go into `packages/site-kit/site-photos/places/`.
 */

const ROOT = process.cwd();
const PHOTO_PATH = /\/images\/(stock|backgrounds|screenshots)\//;

// The registry itself, and the blog's sample articles (kept by the owner as
// the blog's fallback content, not places on a page).
const ALLOWED = [/^\.\.\/\.\.\/packages\/site-kit\/site-photos\/places\//, /^lib\/data\/blog\.ts$/];

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sources(full);
    return /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

describe("site photographs have one source", () => {
  it("no page, component or data file names a photograph file directly", () => {
    const offenders = ["app", "components", "lib", "../../packages/api", "../../packages/auth", "../../packages/theme", "../../packages/ui", "../../packages/site-kit", "../../packages/backoffice"]
      .flatMap((dir) => sources(join(ROOT, dir)))
      .map((file) => relative(ROOT, file).replaceAll("\\", "/"))
      .filter((file) => !ALLOWED.some((allowed) => allowed.test(file)))
      .flatMap((file) =>
        readFileSync(join(ROOT, file), "utf8")
          .split("\n")
          .map((line, i) => ({ file, line: i + 1, text: line }))
          .filter(({ text }) => PHOTO_PATH.test(text) && !/^\s*(\/\*|\*|\/\/)/.test(text)),
      )
      .map(({ file, line }) => `${file}:${line}`);

    expect(offenders).toEqual([]);
  });
});
