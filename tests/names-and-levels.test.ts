import { describe, expect, it } from "vitest";

import { initials } from "@/lib/utils";

/**
 * Route comparison, 8 December, items 2 and 3.
 *
 * Avatars took their letters from honorifics ("Dr. Chukwuemeka Obi" became
 * "DC"; DESIGN shows "CO").
 */
describe("initials", () => {
  it.each([
    ["Dr. Chukwuemeka Obi", "CO"],
    ["Mrs. Ngozi Eze", "NE"],
    ["Mr. Tunde Adeyemi", "TA"],
    ["Alhaji Musa Garba", "MG"],
    ["Prof Ada Okafor", "AO"],
    ["Kuyash Research Team", "KR"],
    ["Farm team", "FT"],
    ["Chinedu", "C"],
  ])("%s → %s", (name, expected) => {
    expect(initials(name)).toBe(expected);
  });

  it("keeps a name that is only an honorific rather than returning nothing", () => {
    expect(initials("Dr.")).toBe("D");
  });
});

