/**
 * Browser extensions (Grammarly, ColorZilla, some password managers) add
 * attributes to <body> before React takes over, so every page in a browser
 * with one of them failed hydration in development. `suppressHydrationWarning`
 * on <body> ignores attribute differences on that one element only; real
 * mismatches anywhere below it are still reported. Owner decision,
 * 17 December 2026. The driver and staff apps are suspended and left alone.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..", "..", "..");

describe.each(["apps/site/app/layout.tsx", "apps/admin/app/layout.tsx"])("%s", (file) => {
  it("lets extensions add attributes to <body> without a hydration error", () => {
    const source = readFileSync(join(ROOT, file), "utf8");
    const body = source.match(/<body\b[^>]*>/)?.[0] ?? "";
    expect(body).toContain("suppressHydrationWarning");
  });

  it("does not suppress the warning on <html>", () => {
    const source = readFileSync(join(ROOT, file), "utf8");
    const html = source.match(/<html\b[^>]*>/)?.[0] ?? "";
    expect(html).not.toContain("suppressHydrationWarning");
  });
});
