/**
 * WCAG contrast, measured from the design tokens (Phase 7, DS-1 and DS-6).
 *
 * Shared by `tests/design-tokens.test.ts`, which fails a role pair below its
 * minimum, and the style page (DS-6), which shows the measured ratios, so the two
 * cannot disagree. Pure functions; reading `globals.css` is the caller's job.
 */

export type RGB = [number, number, number];

/** Every `--name: value;` in a stylesheet (last wins), resolved through `var(--other)`. */
export function cssTokens(css: string): (name: string) => string {
  const vars = new Map<string, string>();
  for (const match of css.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    vars.set(match[1]!, match[2]!.trim());
  }
  return function token(name: string): string {
    let value = vars.get(name);
    if (value === undefined) throw new Error(`${name} is not defined in packages/theme/globals.css`);
    for (let hops = 0; hops < 5; hops++) {
      const ref = value.match(/^var\((--[a-z0-9-]+)\)$/i);
      if (!ref) break;
      const next = vars.get(ref[1]!);
      if (next === undefined) throw new Error(`${ref[1]} (from ${name}) is not defined`);
      value = next;
    }
    return value;
  };
}

/** A six-digit hex or an rgb()/rgba() colour. */
export function parseColour(value: string): { rgb: RGB; alpha: number } {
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

/** A translucent foreground composited over an opaque background. */
export function over(fg: string, bg: string): RGB {
  const f = parseColour(fg);
  const b = parseColour(bg).rgb;
  return f.rgb.map((c, i) => f.alpha * c + (1 - f.alpha) * b[i]!) as RGB;
}

export function luminance([r, g, b]: RGB): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** The contrast ratio of `fg` drawn on `bg`, from 1 to 21. */
export function contrast(fg: string, bg: string): number {
  const a = luminance(over(fg, bg));
  const b = luminance(parseColour(bg).rgb);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
