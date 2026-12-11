import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * BO-3 (`product-docs/14_BACK_OFFICE_SPEC.md`): the "today and customers"
 * screens are on the design tokens. The overview, the guard, orders,
 * delivery, analytics, users, applications, the newsletter and /driver.
 *
 * Nothing here may reach for a Tailwind grey or a raw colour, a size off the
 * type scale, a serif below headline size, monospace, a raw hex value, or a browser
 * prompt. BO-7 widens the colour and prompt guards to the whole back office.
 */

const ROOT = process.cwd();
const FILES = [
  // The site's page files for these screens (SA-2 moved the screens themselves).
  "app/admin/orders", "app/admin/delivery", "app/admin/analytics", "app/admin/users",
  "app/admin/applications", "app/admin/subscribers",
  "../../packages/backoffice/AdminOverviewClient.tsx",
  "../../packages/backoffice/AdminGuard.tsx",
  "../../packages/backoffice/orders",
  "../../packages/backoffice/delivery",
  "../../packages/backoffice/analytics",
  "../../packages/backoffice/users",
  "../../packages/backoffice/applications",
  "../../packages/backoffice/subscribers",
  "app/driver",
  "../../packages/backoffice/driver",
];

function sourceFiles(): { path: string; text: string }[] {
  const out: string[] = [];
  const walk = (path: string) => {
    if (statSync(path).isDirectory()) for (const entry of readdirSync(path)) walk(join(path, entry));
    else if (/\.tsx?$/.test(path)) out.push(path);
  };
  for (const entry of FILES) walk(join(ROOT, entry));
  return out.map((path) => ({ path: relative(ROOT, path), text: withoutComments(readFileSync(path, "utf8")) }));
}

function withoutComments(text: string): string {
  return text
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, (block) => block.replace(/[^\n]/g, " "))
    .replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, " "))
    .replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

const RULES: [string, RegExp][] = [
  [
    "a Tailwind grey or raw colour",
    /\b(bg|text|border|ring|divide|from|to|via|fill|stroke|outline|placeholder)-(gray|slate|zinc|neutral|stone|red|green|amber|yellow|emerald|blue|orange|lime|teal|sky|indigo|rose|pink|purple)-\d/,
  ],
  ["black or white with opacity as a colour", /\bbg-black\b/],
  ["a size off the type scale", /\btext-(xs|sm|lg|xl|2xl|3xl|4xl|\[\d+px\])(?![\w-])/],
  // Playfair is for headlines of 24px and up (spec 09). The approved SA-7
  // overview sets its date in it (SA-8b, owner-approved mockup), so a serif
  // is allowed on a line that also sets text-h1 or text-h2, and nowhere else.
  ["a serif below headline size", /^(?!.*\btext-h[12]\b).*\bfont-serif\b/],
  ["monospace", /\bfont-mono\b/],
  ["a radius off the tokens", /\brounded-(sm|md|lg|xl|2xl|3xl|full)\b/],
  ["a shadow off the tokens", /\bshadow-(sm|md|lg|xl|2xl)\b/],
  ["a legacy brand colour", /\b(text|bg|border|ring)-(primary|secondary|primary-dark|brand|muted|subtle|edge|mist)\b/],
  ["a raw hex colour", /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/],
  ["a browser prompt, confirm or alert", /\b(window\.)?(prompt|confirm|alert)\(/],
];

describe("BO-3 screens are on the tokens", () => {
  it("finds the files it is meant to scan", () => {
    const paths = sourceFiles().map((file) => file.path);
    expect(paths).toContain("../../packages/backoffice/orders/OrdersClient.tsx");
    expect(paths).toContain("../../packages/backoffice/driver/DriverClient.tsx");
    expect(paths.length).toBeGreaterThanOrEqual(14);
  });

  for (const [name, pattern] of RULES) {
    it(`uses no ${name}`, () => {
      const found: string[] = [];
      for (const { path, text } of sourceFiles()) {
        text.split("\n").forEach((line, i) => {
          if (pattern.test(line)) found.push(`${path}:${i + 1}: ${line.trim()}`);
        });
      }
      expect(found).toEqual([]);
    });
  }
});
