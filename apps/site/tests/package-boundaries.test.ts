import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * Packages are shared by every app (spec 23). A package that imports from an
 * app with `@/` builds only inside that app and breaks the others, so the
 * shared code would quietly stop being shared.
 */

const PACKAGES = join(__dirname, "..", "..", "..", "packages");

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    if (entry === "node_modules") return [];
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(ts|tsx|mts|mjs)$/.test(entry) ? [path] : [];
  });
}

describe("package boundaries", () => {
  it("finds the packages it is meant to scan", () => {
    const files = sources(PACKAGES).map((file) => relative(PACKAGES, file));
    expect(files).toContain("site-kit/store/useCartStore.ts");
    expect(files).toContain("ui/Button.tsx");
  });

  it("no package imports from an app", () => {
    const offenders = sources(PACKAGES).flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .map((line, i) => ({ file: relative(PACKAGES, file), line: i + 1, text: line }))
        .filter(({ text }) => /(from|import\(|vi\.mock\()\s*["']@\//.test(text))
        .map(({ file, line }) => `${file}:${line}`),
    );
    expect(offenders).toEqual([]);
  });
});
