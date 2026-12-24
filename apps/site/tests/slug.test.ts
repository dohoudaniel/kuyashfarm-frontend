import { describe, expect, it } from "vitest";

import { isSlug } from "@/lib/slug";

/** An address no product can have costs no API call (A4 FSEC-1). */
describe("isSlug", () => {
  it.each(["fresh-tomatoes", "egg_crate-30", "A1"])("accepts %s", (slug) => {
    expect(isSlug(slug)).toBe(true);
  });
  it.each(["", "a b", "tomatoes.php", "%2e%2e", "\u1ECD\u0300", "x".repeat(256)])("refuses %j", (slug) => {
    expect(isSlug(slug)).toBe(false);
  });
});
