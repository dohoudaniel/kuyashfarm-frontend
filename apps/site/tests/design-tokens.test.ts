import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { contrast, cssTokens } from "@/lib/contrast";

/**
 * The design system's tokens (Phase 7, DS-1; `product-docs/09_DESIGN_SYSTEM_SPEC.md`).
 *
 * The tokens live in `packages/theme/globals.css` as Tailwind theme variables. This test
 * pins their values and measures every colour role pair the spec promises, so
 * a token cannot be nudged into failing contrast without a red test.
 */

const CSS = readFileSync(join(__dirname, "..", "..", "..", "packages", "theme", "globals.css"), "utf8");

/** A token's value, following `var(--other)` references to the end. */
const token = cssTokens(CSS);

describe("type scale", () => {
  it.each([
    ["caption", "0.75rem", "1.5"],
    ["small", "0.875rem", "1.5"],
    ["base", "1rem", "1.5"],
    ["lead", "1.125rem", "1.4"],
    ["h4", "1.375rem", "1.25"],
    ["h3", "1.75rem", "1.2"],
    ["h2", "2.25rem", "1.1"],
    ["h1", "3rem", "1.05"],
    ["display", "4rem", "1.05"],
  ])("text-%s is %s with line height %s", (name, size, leading) => {
    expect(token(`--text-${name}`)).toBe(size);
    expect(token(`--text-${name}--line-height`)).toBe(leading);
  });
});

describe("layout, radii and motion", () => {
  it.each([
    ["--spacing-section-sm", "3rem"],
    ["--spacing-section", "5rem"],
    ["--spacing-section-lg", "7.5rem"],
    ["--container-content", "80rem"],
    ["--radius-card", "1rem"],
    ["--radius-input", "0.75rem"],
    ["--radius-pill", "9999px"],
  ])("%s is %s", (name, value) => {
    expect(token(name)).toBe(value);
  });

  it("has one entrance: a 10 px rise over 220 ms on the quick ease-out", () => {
    expect(token("--animate-rise-in")).toBe("rise-in 220ms var(--ease-out-quick) both");
    expect(CSS).toMatch(/@keyframes rise-in\s*\{[^}]*from\s*\{[^}]*opacity:\s*0;[^}]*translateY\(10px\)/);
  });
});

const WHITE = "#ffffff";
const CREAM = () => token("--color-cream");
const INK = () => token("--color-ink");
const DARK2 = () => token("--color-dark2");

describe("colour roles meet contrast", () => {
  const TEXT = 4.5;
  const NON_TEXT = 3;

  const pairs: [string, () => string, () => string, number][] = [
    ["secondary text on white", () => token("--color-body"), () => WHITE, TEXT],
    ["secondary text on cream", () => token("--color-body"), CREAM, TEXT],
    ["secondary text on ink", () => token("--color-on-dark-body"), INK, TEXT],
    ["secondary text on dark2", () => token("--color-on-dark-body"), DARK2, TEXT],
    ["label on white", () => token("--color-label"), () => WHITE, TEXT],
    ["label on cream", () => token("--color-label"), CREAM, TEXT],
    ["label on mist", () => token("--color-label"), () => token("--color-mist"), TEXT],
    ["label on ink", () => token("--color-on-dark-label"), INK, TEXT],
    ["label on dark2", () => token("--color-on-dark-label"), DARK2, TEXT],
    ["primary action text", () => WHITE, () => token("--color-action"), TEXT],
    ["primary action on dark", INK, () => token("--color-action-on-dark"), TEXT],
    ["accent text on cream", () => token("--color-accent-strong"), CREAM, TEXT],
    ["accent text on white", () => token("--color-accent-strong"), () => WHITE, TEXT],
    ["accent text on dark2", () => token("--color-wheat"), DARK2, TEXT],
    ["error text on white", () => token("--color-error"), () => WHITE, TEXT],
    ["error text on dark2", () => token("--color-error-on-dark"), DARK2, TEXT],
    ["control border on white", () => token("--color-control"), () => WHITE, NON_TEXT],
    ["control border on cream", () => token("--color-control"), CREAM, NON_TEXT],
    ["control border on dark2", () => token("--color-control-on-dark"), DARK2, NON_TEXT],
    ["error border on white", () => token("--color-error-border"), () => WHITE, NON_TEXT],
    // The back office's page background (BO-1): its text and labels sit on it.
    ["secondary text on canvas", () => token("--color-body"), () => token("--color-canvas"), TEXT],
    ["label on canvas", () => token("--color-label"), () => token("--color-canvas"), TEXT],
    ["control border on canvas", () => token("--color-control"), () => token("--color-canvas"), NON_TEXT],
    // The redesign's wash (SA-8): selected rows, tags and soft buttons.
    ["text on wash", () => token("--color-ink"), () => token("--color-wash"), TEXT],
    ["label on wash", () => token("--color-label"), () => token("--color-wash"), TEXT],
    ["secondary text on wash", () => token("--color-body"), () => token("--color-wash"), TEXT],
  ];

  it.each(pairs)("%s", (_name, fg, bg, minimum) => {
    expect(contrast(fg(), bg())).toBeGreaterThanOrEqual(minimum);
  });

  it.each(["neutral", "info", "success", "warning", "danger"])("the %s tone reads on its own background", (tone) => {
    expect(contrast(token(`--color-tone-${tone}`), token(`--color-tone-${tone}-bg`))).toBeGreaterThanOrEqual(TEXT);
  });
});

describe("one source for colour", () => {
  it("packages/theme/tokens.ts holds no colour values of its own", () => {
    const source = readFileSync(join(__dirname, "..", "..", "..", "packages", "theme", "tokens.ts"), "utf8");
    expect(source).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});

describe("the eyebrow label (DS-3)", () => {
  const body = CSS.match(/@utility eyebrow\s*\{([^}]*)\}/)?.[1] ?? "";

  it("is Inter at the 12 px floor, semibold, small caps, tracked 0.08em", () => {
    expect(body).toMatch(/font-family:\s*var\(--font-sans\)/);
    expect(body).toMatch(/font-size:\s*var\(--text-caption\)/);
    expect(body).toMatch(/font-weight:\s*600/);
    expect(body).toMatch(/text-transform:\s*uppercase/);
    expect(body).toMatch(/letter-spacing:\s*0\.08em/);
  });

  it("leaves colour to text-label or text-on-dark-label", () => {
    expect(body).not.toMatch(/(^|;|\s)color:/);
  });
});
