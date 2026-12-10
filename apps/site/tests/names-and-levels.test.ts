import { describe, expect, it } from "vitest";

import { initials, levelLabel } from "@kuyash/ui/utils";

/**
 * Route comparison, 8 December, items 2 to 4.
 *
 * Avatars took their letters from honorifics ("Dr. Chukwuemeka Obi" became
 * "DC"; DESIGN shows "CO"), and academy levels printed the API's raw values
 * ("ALL_LEVELS") where DESIGN prints "All Levels".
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

describe("levelLabel", () => {
  it.each([
    ["BEGINNER", "Beginner"],
    ["INTERMEDIATE", "Intermediate"],
    ["ADVANCED", "Advanced"],
    ["ALL_LEVELS", "All Levels"],
    ["All Levels", "All Levels"],
    ["", ""],
  ])("%s → %s", (raw, expected) => {
    expect(levelLabel(raw)).toBe(expected);
  });
});
