import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The design system's tokens (Phase 7, DS-1; `product-docs/09_DESIGN_SYSTEM_SPEC.md`).
 *
 * The tokens live in `app/globals.css` as Tailwind theme variables. This test
 * pins their values and measures every colour role pair the spec promises, so
 * a token cannot be nudged into failing contrast without a red test.
 */

const CSS = readFileSync(join(__dirname, "..", "app", "globals.css"), "utf8");

/** Every `--name: value;` in the stylesheet, last definition wins. */
const VARS = new Map<string, string>();
for (const match of CSS.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
  VARS.set(match[1]!, match[2]!.trim());
}

/** A token's value, following `var(--other)` references to the end. */
function token(name: string): string {
  let value = VARS.get(name);
  if (value === undefined) throw new Error(`${name} is not defined in app/globals.css`);
  for (let hops = 0; hops < 5; hops++) {
    const ref = value.match(/^var\((--[a-z0-9-]+)\)$/i);
    if (!ref) break;
    const next = VARS.get(ref[1]!);
    if (next === undefined) throw new Error(`${ref[1]} (from ${name}) is not defined`);
    value = next;
  }
  return value;
}

type RGB = [number, number, number];

function parse(value: string): { rgb: RGB; alpha: number } {
  const hex = value.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = Number.parseInt(hex[1]!, 16);
    return { rgb: [(n >> 16) & 255, (n >> 8) & 255, n & 255], alpha: 1 };
  }
  const rgba = value.match(/^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/i);
  if (rgba) {
    return {
      rgb: [Number(rgba[1]), Number(rgba[2]), Number(rgba[3])],
      alpha: rgba[4] === undefined ? 1 : Number(rgba[4]),
    };
  }
  throw new Error(`Cannot read colour "${value}"`);
}

function over(fg: string, bg: string): RGB {
  const f = parse(fg);
  const b = parse(bg).rgb;
  return f.rgb.map((c, i) => f.alpha * c + (1 - f.alpha) * b[i]!) as RGB;
}

function luminance([r, g, b]: RGB): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(fg: string, bg: string): number {
  const a = luminance(over(fg, bg));
  const b = luminance(parse(bg).rgb);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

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
  ];

  it.each(pairs)("%s", (_name, fg, bg, minimum) => {
    expect(contrast(fg(), bg())).toBeGreaterThanOrEqual(minimum);
  });

  it.each(["neutral", "info", "success", "warning", "danger"])("the %s tone reads on its own background", (tone) => {
    expect(contrast(token(`--color-tone-${tone}`), token(`--color-tone-${tone}-bg`))).toBeGreaterThanOrEqual(TEXT);
  });
});

describe("one source for colour", () => {
  it("lib/tokens.ts holds no colour values of its own", () => {
    const source = readFileSync(join(__dirname, "..", "lib", "tokens.ts"), "utf8");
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
