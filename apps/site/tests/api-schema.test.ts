import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

// A plain .mjs build script, shared with `npm run api:sync`.
import { generateSchemaTypes } from "../../../packages/api/scripts/api-schema.mjs";

/**
 * The generated API types are never stale.
 *
 * `packages/api/openapi.yaml` is a copy of the backend's committed schema, and
 * `packages/api/schema.d.ts` is generated from it (product-docs/03_API_CONTRACT.md
 * section 5, rule 2). If somebody refreshes the copy without regenerating,
 * or edits the generated file by hand, the types stop describing the API the
 * code is compiled against — and nothing else would notice. Fix with
 * `npm run api:sync`.
 */

const API = join(process.cwd(), "..", "..", "packages", "api");
const YAML = join(API, "openapi.yaml");
const TYPES = join(API, "schema.d.ts");

describe("generated API types", () => {
  it("keeps a copy of the backend's schema and the types generated from it", () => {
    expect(existsSync(YAML), "packages/api/openapi.yaml").toBe(true);
    expect(existsSync(TYPES), "packages/api/schema.d.ts").toBe(true);
  });

  it("matches what the copied schema generates", async () => {
    const expected = await generateSchemaTypes(readFileSync(YAML, "utf8"));
    expect(readFileSync(TYPES, "utf8") === expected, "schema.d.ts is stale: run `npm run api:sync`").toBe(true);
  }, 30_000);

  it("describes the endpoints the cart and checkout depend on", () => {
    const types = readFileSync(TYPES, "utf8");
    for (const path of ["/api/v1/cart/", "/api/v1/cart/merge/", "/api/v1/checkout/orders/", "/api/v1/auth/refresh/"]) {
      expect(types, path).toContain(`"${path}"`);
    }
  });
});
