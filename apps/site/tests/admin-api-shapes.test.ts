import { describe, expect, expectTypeOf, it } from "vitest";

import type { InventoryRow } from "@kuyash/api/admin";
import type { components } from "@kuyash/api/schema";

/**
 * The hand-written back-office types against the generated schema (step 7).
 *
 * `InventoryRow` declared a `product` field the API never sent, and the
 * inventory screen crashed on the real rows while its tests, built on the
 * type, passed. tsc checks these: a field the schema does not have fails
 * the type check, not a customer.
 */

type Inventory = components["schemas"]["Inventory"];

describe("back-office types match the API", () => {
  it("InventoryRow uses only fields an inventory row has", () => {
    expectTypeOf<Exclude<keyof InventoryRow, keyof Inventory>>().toEqualTypeOf<never>();
    // And the two the screen cannot work without.
    expectTypeOf<Inventory["id"]>().toEqualTypeOf<string>();
    expectTypeOf<Inventory["product_slug"]>().toEqualTypeOf<string>();
    expect(true).toBe(true);
  });
});
