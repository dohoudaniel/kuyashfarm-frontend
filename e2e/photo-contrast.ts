import type { Page } from "@playwright/test";

/**
 * Text on photographs (Phase 7 step 7, VR-3; `product-docs/15_VERIFY_SPEC.md`).
 *
 * axe cannot measure text over an image, so this does it the way a person
 * with a colour picker would, everywhere at once:
 * 1. find text whose block has a photograph behind it (an `<img>` covering
 *    most of a section, under the text), and that does not sit on its own
 *    solid panel;
 * 2. hide all text, gradient text included, and screenshot the area behind
 *    each piece (the text's own box, not its element's, so a button's
 *    border is left out);
 * 3. take the worst 5% of those pixels: the lightest for light text, the
 *    darkest for dark text;
 * 4. compare the text colour (blended by its alpha) against that.
 *
 * Shades and scrims stay in the screenshot, as they should: they are part of
 * what the text is read against.
 */

export interface PhotoText {
  label: string;
  ratio: number;
  required: number;
}

interface Candidate {
  label: string;
  rect: { x: number; y: number; width: number; height: number };
  color: [number, number, number, number];
  large: boolean;
}

export async function photoTexts(page: Page): Promise<PhotoText[]> {
  const candidates: Candidate[] = await page.evaluate(() => {
    // Any CSS colour (Tailwind writes `text-white/70` as oklab) to sRGB and
    // alpha, by painting one pixel with it.
    const swatch = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    function rgba(value: string): [number, number, number, number] {
      swatch.clearRect(0, 0, 1, 1);
      swatch.fillStyle = value;
      swatch.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = swatch.getImageData(0, 0, 1, 1).data;
      return [r!, g!, b!, a! / 255];
    }

    /**
     * A photograph behind this text: an <img> covering most of an ancestor
     * block and lying under the text itself (one beside it, in the next
     * column, does not count).
     */
    function photoBlock(el: Element, text: DOMRect): Element | null {
      const cx = text.x + text.width / 2;
      const cy = text.y + text.height / 2;
      for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
        const box = node.getBoundingClientRect();
        if (box.width < 200 || box.height < 150) continue;
        for (const img of Array.from(node.querySelectorAll(":scope img, :scope > * > img, :scope > * > * > img"))) {
          if (img.contains(el)) continue;
          const style = getComputedStyle(img);
          if (style.position !== "absolute" && style.position !== "fixed") continue;
          const r = img.getBoundingClientRect();
          const under = cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom;
          if (under && r.width * r.height >= 0.5 * box.width * box.height) return node;
        }
      }
      return null;
    }

    /** On its own solid panel inside the photo block: not text on a photograph. */
    function onPanel(el: Element, block: Element): boolean {
      for (let node: Element | null = el; node && node !== block; node = node.parentElement) {
        const [, , , a] = rgba(getComputedStyle(node).backgroundColor);
        if (a >= 0.9) return true;
      }
      return false;
    }

    const out: Candidate[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const seen = new Set<Element>();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      if (!el || seen.has(el) || !(node.textContent ?? "").trim()) continue;
      seen.add(el);
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || Number(style.opacity) === 0 || el.closest("[aria-hidden='true'], .sr-only")) continue;
      // Gradient text (`text-transparent bg-clip-text`) has no one colour to
      // measure; the step 7 report lists it for a look by eye.
      if (rgba(style.color)[3] === 0) continue;
      // The text's own box: an element's box takes in its padding and border,
      // and a light button border is not what the letters are read against.
      const range = document.createRange();
      range.selectNodeContents(node);
      const box = range.getBoundingClientRect();
      if (box.width < 2 || box.height < 2) continue;
      const block = photoBlock(el, box);
      if (!block || onPanel(el, block)) continue;
      const size = parseFloat(style.fontSize);
      const bold = Number(style.fontWeight) >= 700;
      out.push({
        label: `<${el.tagName.toLowerCase()}> "${(node.textContent ?? "").trim().slice(0, 40)}"`,
        rect: { x: box.x + window.scrollX, y: box.y + window.scrollY, width: box.width, height: box.height },
        color: rgba(style.color),
        large: size >= 24 || (bold && size >= 18.66),
      });
    }
    return out;
  });

  if (candidates.length === 0) return [];

  // Gradient text is painted by a background clipped to the letters, which a
  // transparent colour leaves showing: hide it outright, or a neighbour's
  // box takes its light letters for the photo (WebKit, /blog, 390 px).
  await page.evaluate(() => {
    for (const el of Array.from(document.querySelectorAll("body *"))) {
      const style = getComputedStyle(el);
      const clip = style.backgroundClip || style.getPropertyValue("-webkit-background-clip");
      if (clip === "text") el.setAttribute("data-photo-contrast-clip", "");
    }
  });
  const hide = await page.addStyleTag({
    content:
      "*, *::before, *::after { color: transparent !important; text-shadow: none !important; -webkit-text-stroke: 0 !important; }" +
      " [data-photo-contrast-clip] { visibility: hidden !important; }",
  });
  const results: PhotoText[] = [];
  for (const candidate of candidates) {
    const shot = await page.screenshot({ fullPage: true, clip: candidate.rect, animations: "disabled" });
    const worst = await page.evaluate(
      async ({ data, light }) => {
        const img = new Image();
        img.src = `data:image/png;base64,${data}`;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        const px = ctx.getImageData(0, 0, img.width, img.height).data;
        const lum = (r: number, g: number, b: number) => {
          const c = [r, g, b].map((v) => {
            const s = v / 255;
            return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
        };
        const pixels: { l: number; rgb: [number, number, number] }[] = [];
        for (let i = 0; i < px.length; i += 4) pixels.push({ l: lum(px[i]!, px[i + 1]!, px[i + 2]!), rgb: [px[i]!, px[i + 1]!, px[i + 2]!] });
        pixels.sort((a, b) => a.l - b.l);
        const index = light ? Math.floor(pixels.length * 0.95) : Math.floor(pixels.length * 0.05);
        return pixels[Math.min(index, pixels.length - 1)]!.rgb;
      },
      { data: shot.toString("base64"), light: lightText(candidate.color) },
    );
    const [r, g, b, a] = candidate.color;
    const text: [number, number, number] = [r * a + worst[0] * (1 - a), g * a + worst[1] * (1 - a), b * a + worst[2] * (1 - a)];
    results.push({ label: candidate.label, ratio: contrast(text, worst), required: candidate.large ? 3 : 4.5 });
  }
  await hide.evaluate((el) => (el as Element).remove());
  await page.evaluate(() => {
    for (const el of Array.from(document.querySelectorAll("[data-photo-contrast-clip]"))) {
      el.removeAttribute("data-photo-contrast-clip");
    }
  });
  return results;
}

function luminance([r, g, b]: [number, number, number]): number {
  const c = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}

function lightText([r, g, b]: [number, number, number, number]): boolean {
  return luminance([r, g, b]) > 0.4;
}

export function contrast(a: [number, number, number], b: [number, number, number]): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}
