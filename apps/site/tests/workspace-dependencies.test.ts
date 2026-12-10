import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { builtinModules } from "node:module";
import { join, relative } from "node:path";

/**
 * Every workspace declares the libraries it imports (spec 23).
 *
 * Locally every workspace shares one `node_modules`, so a package that
 * imports `clsx` works as long as any app lists it. Vercel installs only the
 * app being built and the workspaces it depends on: the admin app's first
 * build failed on `clsx`, `tailwind-merge`, `zustand` and the editor, which
 * only the site listed. This test fails the same way, before a deploy does.
 */

const ROOT = join(__dirname, "..", "..", "..");
const WORKSPACES = [
  ...readdirSync(join(ROOT, "packages")).map((name) => `packages/${name}`),
  "apps/admin",
  "apps/staff",
  "apps/driver",
  "apps/site",
];

const SKIP = new Set(["node_modules", ".next", "e2e", "tests", "public", "test-results"]);

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    if (SKIP.has(entry)) return [];
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(ts|tsx|mts|mjs)$/.test(entry) && !/\.test\.tsx?$/.test(entry) ? [path] : [];
  });
}

// Import specifiers only: `from "x"`, `import "x"`, `import("x")`, at the
// start of a statement, so strings that mention "from" are not read.
const IMPORT =
  /^\s*(?:import|export)\b[^;'"]*?\bfrom\s*["']([^"']+)["']|^\s*import\s*["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']\s*\)/gm;

function packageName(specifier: string): string | null {
  if (specifier.startsWith(".") || specifier.startsWith("@/") || specifier.startsWith("node:"))
    return null;
  const parts = specifier.split("/");
  const name = specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
  return builtinModules.includes(name) ? null : name;
}

function declared(workspace: string): Set<string> {
  const manifest = JSON.parse(readFileSync(join(ROOT, workspace, "package.json"), "utf8"));
  return new Set([
    manifest.name,
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.peerDependencies ?? {}),
    // Build-time only: config files run by Next and PostCSS.
    ...Object.keys(manifest.devDependencies ?? {}),
  ]);
}

describe("workspace dependencies", () => {
  it("reads real imports", () => {
    const text = readFileSync(join(ROOT, "packages/ui/utils.ts"), "utf8");
    const found = [...text.matchAll(IMPORT)].map((m) => m[1] ?? m[2] ?? m[3]);
    expect(found).toContain("clsx");
  });

  it.each(WORKSPACES)("%s declares every library it imports", (workspace) => {
    const own = declared(workspace);
    const missing = new Set<string>();
    for (const file of sources(join(ROOT, workspace))) {
      for (const match of readFileSync(file, "utf8").matchAll(IMPORT)) {
        const name = packageName(match[1] ?? match[2] ?? match[3]);
        if (name && !own.has(name)) missing.add(`${name} (${relative(ROOT, file)})`);
      }
    }
    expect([...missing].sort()).toEqual([]);
  });
});
