import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Sentence case on the home page, header, footer and 404 (Phase 7 step 3,
 * HN-9; `product-docs/11_HOME_NAV_SPEC.md`). The shop moved in step 2; the
 * other pages follow in their own steps, when their files join the list.
 *
 * Text a visitor reads (string literals and JSX text) fails when, after its
 * first word, a word that is not a proper noun starts with a capital:
 * "Our Work", "Shop Now", "Get In Touch". Comments and class names are not
 * checked. A name that is always capitalised goes in PROPER, not around it.
 */

const ROOT = process.cwd();
const FILES = [
  "app/page.tsx", "app/market/page.tsx", "components/story", "app/not-found.tsx", "components/sections/Hero.tsx", "components/home", "components/layout",
  // Phase 7 step 4 (SP-9): the service and project templates and /projects.
  "app/services", "app/projects", "components/showcase", "components/projects",
  // Phase 7 step 5 (AB-8): the academy, About and the business pages.
  "app/academy", "components/academy", "app/about", "app/become-distributor", "app/become-wholesaler",
  "components/applications",
  // Phase 7 step 6 (BO-6): the back office and the driver's screen.
  "app/admin", "app/driver", "../../packages/backoffice",
  // SA-2: components/showcase and components/projects moved here in part.
  "../../packages/site-kit/showcase", "../../packages/site-kit/projects",
];

/** Always capitalised: places, the company, products and brands. */
const PROPER = new Set([
  "Kuyash", "Integrated", "Farm", "Farms", "Ltd", "Uke", "Karu", "Nasarawa", "State", "Nigeria", "Nigerian",
  "Abuja", "Lagos", "FCT", "WhatsApp", "Paystack", "Google", "Maps", "Instagram", "Facebook", "LinkedIn",
  "X", "YouTube", "TikTok", "RC", "CAC", "NGN", "I", "Academy",
  // Step 5: the academy's partners and examining body, a place and a sample name in form hints.
  "NABTEB", "IITA", "University", "Ibadan", "Bank", "Agriculture", "Ikeja", "Adaeze", "Okonkwo",
  // Step 6: the back office. Nigeria's six zones, a courier and a sample name
  // in form hints, weekdays, an image format, and the About page by name.
  "North", "South", "East", "West", "Central", "GIG", "Logistics", "Dr", "Chukwuemeka", "Obi",
  "Mon", "Fri", "Tuesdays", "Fridays", "WebP", "About",
]);

function sourceFiles(): { path: string; text: string }[] {
  const out: string[] = [];
  const walk = (path: string) => {
    if (statSync(path).isDirectory()) for (const entry of readdirSync(path)) walk(join(path, entry));
    else if (/\.tsx?$/.test(path)) out.push(path);
  };
  for (const entry of FILES) walk(join(ROOT, entry));
  return out.map((path) => ({ path: relative(ROOT, path), text: readFileSync(path, "utf8") }));
}

function withoutComments(text: string): string {
  return text
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, (block) => block.replace(/[^\n]/g, " "))
    .replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, " "))
    .replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

/** Pieces of visible text on a line: quoted strings and JSX text. */
export function texts(line: string): string[] {
  if (/^\s*import\b|className=|from "|require\(/.test(line)) return [];
  // A template's \${…} is code, not text a visitor reads.
  const quoted = [...line.matchAll(/"([^"\n]*)"|`([^`\n]*)`/g)].map((m) => (m[1] ?? m[2] ?? "").replace(/\$\{[^}]*\}+/g, " "));
  const jsx = [...line.matchAll(/>([^<>{}]+)</g)].map((m) => m[1]!);
  // A line of a multi-line import (`Image as ImageIcon,`) is code too.
  const bare = /^\s*[A-Z][^=(){};<>"'`]*$/.test(line) && !/^\s*\w+ as \w+,?\s*$/.test(line) ? [line] : [];
  return [...quoted, ...jsx, ...bare];
}

export function titleCased(text: string): boolean {
  // Identifiers, paths and keys are not prose.
  if (/^[a-z]+[A-Z]/.test(text) || /[/_]/.test(text.trim().split(/\s+/)[0] ?? "")) return false;
  // Each sentence (or title part, around "|" or ":") starts with a capital.
  return text.split(/[.!?|:—]\s+/).some((sentence) => {
    const words = sentence.replace(/[^\p{L}\s'’-]/gu, " ").split(/\s+/).filter(Boolean);
    return words.slice(1).some((word) => /^\p{Lu}\p{Ll}/u.test(word) && !PROPER.has(word));
  });
}

describe("sentence case on the site and in the back office", () => {
  it("has no Title Case text", () => {
    const found: string[] = [];
    for (const { path, text } of sourceFiles()) {
      withoutComments(text)
        .split("\n")
        .forEach((line, i) => {
          for (const piece of texts(line)) if (titleCased(piece)) found.push(`${path}:${i + 1}: ${piece.trim()}`);
        });
    }
    expect(found).toEqual([]);
  });

  it("the check knows Title Case from a sentence with names in it", () => {
    expect(titleCased("Our Work")).toBe(true);
    expect(titleCased("Get In Touch")).toBe(true);
    expect(titleCased("Shop fresh produce")).toBe(false);
    expect(titleCased("Fresh food from our farm in Uke Karu, Nasarawa State")).toBe(false);
    expect(titleCased("Chat on WhatsApp")).toBe(false);
    expect(titleCased("Prices may be out of date. Everything else works.")).toBe(false);
    expect(titleCased("Kuyash Integrated Farm | Fresh food from our farm")).toBe(false);
  });

  it("reads the text of a template, not the code inside it", () => {
    expect(texts("  `Payment of ${formatPrice(Number(cls.price))} is made on arrival.`").some(titleCased)).toBe(false);
    expect(texts("  `Get In Touch with ${name}`").some(titleCased)).toBe(true);
    // A line of a multi-line import is code, not text (BO-6).
    expect(texts("  Image as ImageIcon,")).toEqual([]);
    expect(texts("  Get In Touch")).toEqual(["  Get In Touch"]);
  });
});
