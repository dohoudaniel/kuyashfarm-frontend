import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

/**
 * A price must not cost a second font download.
 *
 * Google splits Inter by alphabet, and the naira sign (U+20A6) is not in the
 * Latin file but in "Latin extended", 83 KB. Every page with a price fetched
 * that whole file for one character, ahead of the scripts: on slow 3G, about
 * two seconds before the page answered a tap (launch checklist F). The theme
 * carries that one character itself. `e2e/fonts.spec.ts` checks the result.
 */
const css = readFileSync("../../packages/theme/globals.css", "utf8");
const faces = css.match(/@font-face\s*\{[^}]*\}/g) ?? [];
const naira = faces.find((face) => /font-family:\s*"Naira"/.test(face)) ?? "";

describe("the naira sign's own font", () => {
  it("is in the stylesheet, small, and used for nothing else", () => {
    expect(naira).toMatch(/unicode-range:\s*U\+20A6;/i);
    const data = /url\("data:font\/woff2;base64,([^"]+)"\)/.exec(naira)?.[1] ?? "";
    const font = Buffer.from(data, "base64");
    expect(font.subarray(0, 4).toString()).toBe("wOF2");
    expect(font.length).toBeLessThan(2_000);
  });

  it("covers every weight, as the rest of the text does", () => {
    expect(naira).toMatch(/font-weight:\s*100 900;/);
  });

  it("comes before Inter wherever Inter is used", () => {
    const uses = css.split("\n").filter((line) => line.includes("var(--font-inter)"));
    expect(uses.length).toBeGreaterThan(0);
    for (const line of uses) expect(line).toMatch(/"Naira", var\(--font-inter\)/);
  });
});
