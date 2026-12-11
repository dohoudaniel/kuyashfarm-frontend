/**
 * The farm's numbers, from one place (HN-5, audit D-02).
 *
 * The site called the farm "40-acre" in ten places and "56 hectares" in eight
 * others, and said six divisions in one place and seven in another. Now every
 * figure about the farm as a whole comes from here:
 *
 * - farm size, area in use, team size and screen houses: the farm facts staff
 *   fill in under Admin › Settings (`StoreConfig.farm_facts`);
 * - the number of divisions: the division list the navigation shows;
 * - the number of academy programmes: the programmes the API returns.
 *
 * Each fact is a phrase ready to show ("56 hectares") or null, and a null fact
 * is shown nowhere: every sentence that uses one is written to read well
 * without it. `tests/farm-figures.test.ts` fails on a farm-wide figure typed
 * anywhere else in `app/`, `components/` or `lib/`.
 *
 * Plain functions, no React (in site-kit since SA-8d, so the settings screen
 * previews the same phrases): Server Components pass `storeConfig()`, Client
 * Components pass `useStoreConfig()`.
 */

import type { FarmFacts, StoreConfig } from "@kuyash/api/types";
import type { ShowcaseSummary } from "@kuyash/api/showcase";
import { navLinks } from "@kuyash/site-kit/lib/showcase";

export interface Fact {
  /** The number as shown: "56", "25.5", "1,200". */
  value: string;
  /** "hectares", "people", "screen houses" (singular for one). */
  unit: string;
  /** Number and unit: "25.5 hectares". */
  amount: string;
  /** Ready for a sentence: "56 hectares", "25.5 hectares in use". */
  phrase: string;
}

export interface FarmFactPhrases {
  farmSize: Fact | null;
  areaInUse: Fact | null;
  teamSize: Fact | null;
  screenHouses: Fact | null;
  /** "1,200 people trained" by the academy (spec 22). */
  peopleTrained: Fact | null;
  /** Who certifies the academy, e.g. "NABTEB"; null when not set. */
  certification: string | null;
  /** "56-hectare", for "our 56-hectare farm"; null without a size. */
  farmSizeAdjective: string | null;
}

const NUMBER = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 2 });

/** A positive finite number, or null. Decimals arrive as strings ("56.00"). */
function positive(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const value = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function fact(value: number | null, singular: string, plural: string, suffix = ""): Fact | null {
  if (value === null) return null;
  const shown = NUMBER.format(value);
  const unit = value === 1 ? singular : plural;
  const amount = `${shown} ${unit}`;
  return { value: shown, unit, amount, phrase: suffix ? `${amount} ${suffix}` : amount };
}

/** The farm facts as phrases. Accepts the store config, the facts record, or nothing. */
export function farmFacts(source: StoreConfig | FarmFacts | null | undefined): FarmFactPhrases {
  const record: Partial<FarmFacts> =
    (source && "farm_facts" in source ? source.farm_facts : (source as FarmFacts | null | undefined)) ?? {};

  const size = positive(record.farm_size_hectares);
  let inUse = positive(record.area_in_use_hectares);
  // The API refuses an area in use larger than the farm; a stale or hand-edited
  // value that slips through is not shown rather than contradicting the size.
  if (size !== null && inUse !== null && inUse > size) inUse = null;

  return {
    farmSize: fact(size, "hectare", "hectares"),
    areaInUse: fact(inUse, "hectare", "hectares", "in use"),
    teamSize: fact(positive(record.team_size), "person", "people"),
    screenHouses: fact(positive(record.screen_houses), "screen house", "screen houses"),
    peopleTrained: fact(positive(record.people_trained), "person", "people", "trained"),
    certification: record.certification?.trim() || null,
    farmSizeAdjective: size === null ? null : `${NUMBER.format(size)}-hectare`,
  };
}

/**
 * "56-hectare working farm", or just "working farm" without a size, so a
 * sentence reads the same either way: `on our ${sizedFarm(facts, "working farm")}`.
 */
export function sizedFarm(facts: FarmFactPhrases, noun = "farm"): string {
  return facts.farmSizeAdjective ? `${facts.farmSizeAdjective} ${noun}` : noun;
}

/** How many divisions the navigation's "What we grow" list shows. */
export function divisionCount(records: ShowcaseSummary[]): number {
  return navLinks(records).services.length;
}

function counted(count: number, singular: string, plural: string): string | null {
  return count > 0 ? `${NUMBER.format(count)} ${count === 1 ? singular : plural}` : null;
}

/** "7 divisions", or null for none. */
export function divisionsPhrase(count: number): string | null {
  return counted(count, "division", "divisions");
}

/** "8 programmes" from the API's programme list, or null for none. */
export function programmesPhrase(count: number): string | null {
  return counted(count, "programme", "programmes");
}
