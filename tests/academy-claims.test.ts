import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

import * as academy from "@/lib/data/academy";

/**
 * The academy's claims (Phase 7 step 5, AB-1;
 * `product-docs/13_ACADEMY_BUSINESS_SPEC.md`).
 *
 * The owner confirmed six claims on 8 December 2026. They live in one list,
 * `ACADEMY_CLAIMS`, so a claim that stops being true is changed in one place.
 * The "100% hands-on teaching" stat contradicted "60% fieldwork" and is gone.
 */

const ROOT = process.cwd();

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return files(full);
    return /\.(ts|tsx)$/.test(name) ? [relative(ROOT, full).replaceAll("\\", "/")] : [];
  });
}

/** A share of the teaching stated as prose, not a CSS stop such as "60%," in a gradient. */
const SIXTY = /\b60\s?%\s+(of\b|hands-on|fieldwork\b(?! ?["'`)]))/gi;
const HUNDRED_HANDS_ON = /100\s?%["',:\s{}a-z]{0,20}hands-on/i;

const ACADEMY_SOURCES = [...files(join(ROOT, "app", "academy")), ...files(join(ROOT, "components")), "lib/data/academy.ts"];

describe("the academy's claims", () => {
  it("are the six the owner confirmed, each with a title and one sentence", () => {
    const titles = academy.ACADEMY_CLAIMS.map((claim) => claim.title);
    expect(titles).toEqual([
      "NABTEB certified",
      "Research with IITA and the University of Ibadan",
      "Scholarships with the Bank of Agriculture",
      "Job placement support",
      "Qualified instructors",
      "60% fieldwork",
    ]);
    for (const claim of academy.ACADEMY_CLAIMS) {
      expect(claim.text.trim().length, claim.title).toBeGreaterThan(20);
    }
  });

  it("say 60% only through the claims list", () => {
    const offenders = ACADEMY_SOURCES.filter((file) => readFileSync(join(ROOT, file), "utf8").match(SIXTY));
    expect(offenders).toEqual(["lib/data/academy.ts"]);
    const data = readFileSync(join(ROOT, "lib/data/academy.ts"), "utf8");
    expect(data.match(SIXTY)).toHaveLength(1);
  });

  it("never say 100% hands-on", () => {
    const offenders = ACADEMY_SOURCES.filter((file) => HUNDRED_HANDS_ON.test(readFileSync(join(ROOT, file), "utf8")));
    expect(offenders).toEqual([]);
  });

  it("are what the FAQ's matching answers say", () => {
    const answers = academy.ACADEMY_FAQS.map((faq) => faq.answer).join("\n");
    const claim = (title: string) => academy.ACADEMY_CLAIMS.find((c) => c.title === title)!.text;
    for (const title of ["NABTEB certified", "Scholarships with the Bank of Agriculture", "Job placement support", "60% fieldwork"]) {
      expect(answers, title).toContain(claim(title));
    }
  });
});

describe("the academy data file", () => {
  it("keeps only what a page reads", () => {
    expect(Object.keys(academy).sort()).toEqual(["ACADEMY_CLAIMS", "ACADEMY_FAQS", "ADMISSION_STEPS"]);
  });
});
