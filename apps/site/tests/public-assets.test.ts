import { describe, expect, it } from "vitest";
import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * No file in `public/` over 1 MB (A3 section 9).
 *
 * The homepage hero loaded a 16 MB, 4230×3017 JPEG, and the livestock page
 * used a 15 MB one as its share image, which WhatsApp and Facebook download
 * in full. `next/image` resizes what it serves, but the optimiser still has
 * to read the original on every cache miss, and a share image bypasses it
 * entirely. Export photographs at about 2,400 px wide before committing.
 */

const LIMIT = 1024 * 1024;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

describe("public assets", () => {
  it("has no file over 1 MB", () => {
    const root = join(process.cwd(), "public");
    const oversized = walk(root)
      .filter((path) => statSync(path).size > LIMIT)
      .map((path) => `${relative(root, path)} (${(statSync(path).size / LIMIT).toFixed(1)} MB)`);
    expect(oversized).toEqual([]);
  });
});
