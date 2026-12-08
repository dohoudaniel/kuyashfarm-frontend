/**
 * Class merging that knows the design system's tokens (DS-5).
 *
 * `cn` in `lib/utils.ts` uses tailwind-merge's defaults, which do not know the
 * DS-1 text sizes: it reads `text-caption` and `text-label` as two text colours
 * and silently drops the size. This instance is told the scale, radii, section
 * spacings and content width, so a size and a colour role can sit side by side
 * while a later size or radius still wins.
 */

import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const merge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["caption", "small", "lead", "h4", "h3", "h2", "h1", "display"],
      radius: ["input", "card", "pill"],
      spacing: ["section-sm", "section", "section-lg"],
      container: ["content"],
    },
  },
});

export function cx(...inputs: ClassValue[]): string {
  return merge(clsx(inputs));
}
