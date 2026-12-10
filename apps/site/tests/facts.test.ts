import { describe, expect, it } from "vitest";

import type { FarmFacts, StoreConfig } from "@kuyash/api/types";
import type { ShowcaseSummary } from "@kuyash/api/showcase";
import { divisionCount, divisionsPhrase, farmFacts, programmesPhrase, sizedFarm } from "@/lib/facts";

/**
 * The farm's numbers come from one place (HN-5, audit D-02).
 *
 * The site said "40-acre" in ten places and "56 hectares" in eight others, and
 * six divisions here, seven there. Now every page reads the farm facts staff
 * fill in under Admin › Settings, through `lib/facts.ts`, and a fact nobody
 * has filled in is shown nowhere.
 */

const NONE: FarmFacts = {
  farm_size_hectares: null,
  area_in_use_hectares: null,
  team_size: null,
  screen_houses: null,
  people_trained: null,
  certification: "",
};

const ALL: FarmFacts = {
  farm_size_hectares: "56.00",
  area_in_use_hectares: "25.50",
  team_size: 65,
  screen_houses: 13,
  people_trained: null,
  certification: "",
};

function config(facts: FarmFacts | undefined): StoreConfig {
  return { farm_facts: facts } as unknown as StoreConfig;
}

describe("farmFacts", () => {
  it("turns each fact into a phrase ready to show", () => {
    const facts = farmFacts(config(ALL));
    expect(facts.farmSize?.phrase).toBe("56 hectares");
    expect(facts.areaInUse?.phrase).toBe("25.5 hectares in use");
    expect(facts.teamSize?.phrase).toBe("65 people");
    expect(facts.screenHouses?.phrase).toBe("13 screen houses");
  });

  it("keeps the number and its unit apart for a stat", () => {
    const facts = farmFacts(config(ALL));
    expect(facts.farmSize).toMatchObject({ value: "56", unit: "hectares" });
    expect(facts.areaInUse).toMatchObject({ value: "25.5", unit: "hectares", amount: "25.5 hectares" });
    expect(facts.screenHouses).toMatchObject({ value: "13", unit: "screen houses" });
  });

  it("describes the farm by its size when the size is known", () => {
    expect(farmFacts(config(ALL)).farmSizeAdjective).toBe("56-hectare");
    expect(farmFacts(config(NONE)).farmSizeAdjective).toBeNull();
  });

  it("drops trailing zeros but keeps real decimals", () => {
    const facts = farmFacts(config({ ...NONE, farm_size_hectares: "56.10", area_in_use_hectares: "0.25" }));
    expect(facts.farmSize?.value).toBe("56.1");
    expect(facts.areaInUse?.value).toBe("0.25");
  });

  it("groups thousands", () => {
    expect(farmFacts(config({ ...NONE, team_size: 1200 })).teamSize?.phrase).toBe("1,200 people");
  });

  it("uses the singular for one", () => {
    const facts = farmFacts(
      config({ farm_size_hectares: "1.00", area_in_use_hectares: "1", team_size: 1, screen_houses: 1, people_trained: 1, certification: "" }),
    );
    expect(facts.farmSize?.phrase).toBe("1 hectare");
    expect(facts.areaInUse?.phrase).toBe("1 hectare in use");
    expect(facts.teamSize?.phrase).toBe("1 person");
    expect(facts.screenHouses?.phrase).toBe("1 screen house");
    expect(facts.peopleTrained?.phrase).toBe("1 person trained");
    expect(facts.farmSizeAdjective).toBe("1-hectare");
  });

  it("phrases the academy's figures (spec 22)", () => {
    const facts = farmFacts(config({ ...NONE, people_trained: 1200, certification: " NABTEB " }));
    expect(facts.peopleTrained?.phrase).toBe("1,200 people trained");
    expect(facts.certification).toBe("NABTEB");
  });

  it("gives nothing for a fact staff have not filled in", () => {
    expect(farmFacts(config(NONE))).toEqual({
      farmSize: null,
      areaInUse: null,
      teamSize: null,
      screenHouses: null,
      peopleTrained: null,
      certification: null,
      farmSizeAdjective: null,
    });
  });

  it("gives nothing when the settings could not be loaded, or predate the facts", () => {
    for (const source of [null, undefined, config(undefined)]) {
      const facts = farmFacts(source);
      expect(facts.farmSize).toBeNull();
      expect(facts.teamSize).toBeNull();
    }
  });

  it("gives nothing for a value that is not a positive number", () => {
    const facts = farmFacts(
      config({ farm_size_hectares: "abc", area_in_use_hectares: "0.00", team_size: 0, screen_houses: -2, people_trained: 0, certification: "  " }),
    );
    expect(facts.farmSize).toBeNull();
    expect(facts.areaInUse).toBeNull();
    expect(facts.teamSize).toBeNull();
    expect(facts.screenHouses).toBeNull();
    expect(facts.peopleTrained).toBeNull();
    // A certification of spaces is no certification (spec 22).
    expect(facts.certification).toBeNull();
  });

  it("does not show an area in use larger than the farm", () => {
    const facts = farmFacts(config({ ...ALL, farm_size_hectares: "20.00", area_in_use_hectares: "25.50" }));
    expect(facts.farmSize?.phrase).toBe("20 hectares");
    expect(facts.areaInUse).toBeNull();
  });

  it("shows the area in use on its own when the size is not set", () => {
    const facts = farmFacts(config({ ...NONE, area_in_use_hectares: "25.50" }));
    expect(facts.areaInUse?.phrase).toBe("25.5 hectares in use");
  });

  it("names the farm with its size, or without it", () => {
    expect(sizedFarm(farmFacts(config(ALL)), "working farm")).toBe("56-hectare working farm");
    expect(sizedFarm(farmFacts(config(NONE)), "working farm")).toBe("working farm");
    expect(sizedFarm(farmFacts(null))).toBe("farm");
  });

  it("accepts the facts record itself", () => {
    expect(farmFacts(ALL).farmSize?.phrase).toBe("56 hectares");
  });
});

function record(slug: string, extra: Partial<ShowcaseSummary> = {}): ShowcaseSummary {
  return {
    kind: "SERVICE",
    slug,
    title: slug,
    summary: "",
    hero_image: null,
    sort_order: 0,
    show_in_nav: true,
    ...extra,
  } as ShowcaseSummary;
}

describe("the division count", () => {
  it("counts the divisions the navigation lists", () => {
    // Nothing published: the built-in seven.
    expect(divisionCount([])).toBe(7);
    // A published page not built in adds one; one taken out of the menu drops one.
    expect(divisionCount([record("mushrooms")])).toBe(8);
    expect(divisionCount([record("poultry", { show_in_nav: false })])).toBe(6);
    // Projects are not divisions.
    expect(divisionCount([record("water-factory", { kind: "PROJECT" })])).toBe(7);
  });

  it("is a phrase, or nothing when there are none", () => {
    expect(divisionsPhrase(7)).toBe("7 divisions");
    expect(divisionsPhrase(1)).toBe("1 division");
    expect(divisionsPhrase(0)).toBeNull();
  });
});

describe("the programme count", () => {
  it("is the number of programmes the API returned, or nothing", () => {
    expect(programmesPhrase(8)).toBe("8 programmes");
    expect(programmesPhrase(1)).toBe("1 programme");
    expect(programmesPhrase(0)).toBeNull();
  });
});
