import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { expect, it } from "vitest";

/**
 * A guide that names a file names one that is there (A4 FSEC-17). The files
 * moved into apps/ and packages/, and the guides went on sending people to
 * where they used to be.
 *
 * Paths are written from the repository's root. The backend's and the product
 * documents' are in other repositories and are not checked.
 */
const ROOT = join(__dirname, "../../..");
const GUIDES = ["README.md", "PROJECT_STRUCTURE.md", ...readdirSync(join(ROOT, "docs")).map((file) => `docs/${file}`)].filter(
  (file) => file.endsWith(".md"),
);

it.each(GUIDES)("%s names files that exist", (guide) => {
  const text = readFileSync(join(ROOT, guide), "utf8");
  const named = [...text.matchAll(/`([\w@.[\]-]+(?:\/[\w@.[\]-]+)+\.(?:tsx?|mjs|css|json|yml|md))`/g)].map((m) => m[1]);

  expect(named.filter((path) => !/^(kuyashfarm-backend|product-docs)\//.test(path) && !existsSync(join(ROOT, path)))).toEqual([]);
});
