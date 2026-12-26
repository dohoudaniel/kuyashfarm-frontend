import type { Page } from "@playwright/test";

/**
 * The audit's probe, kept (Phase 7 step 7, VR-1;
 * `product-docs/15_VERIFY_SPEC.md`). The 7 December audit ran it once as a
 * throwaway script; now it runs on every route at both widths.
 *
 * Five checks, each a list of problems (empty when the page passes):
 * - `overflow`: the page is wider than the screen;
 * - `targets`: a control smaller than 44 × 44 px. Inline text links, which
 *   WCAG 2.5.8 exempts, are skipped: a link inside a sentence. With a mouse,
 *   a link in the site's footer may be 32 px tall (owner, 16 and 26 December
 *   2026); on a touch screen it is 44 px like the rest;
 * - `smallText`: visible text under 12 px;
 * - `landmarks`: not exactly one `h1` and one `main`;
 * - `headings`: a heading that skips a level going down (h2 to h4).
 */

export interface ProbeResult {
  overflow: string[];
  targets: string[];
  smallText: string[];
  landmarks: string[];
  headings: string[];
}

export async function probe(page: Page): Promise<ProbeResult> {
  return page.evaluate(() => {
    const MIN_TARGET = 44;
    const MIN_FOOTER_ROW = 32;
    const MIN_TEXT = 12;
    const mouse = matchMedia("(pointer: fine)").matches;

    /** The site's own footer, not an article's, a receipt's or the basket's. */
    function inSiteFooter(el: Element): boolean {
      const footer = el.closest("footer");
      return footer !== null && !footer.closest("main, article, aside, [role=dialog]");
    }

    function visible(el: Element): boolean {
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity) === 0) return false;
      const box = el.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return false;
      // Visually hidden on purpose (sr-only): a 1 px clipped box.
      if (box.width <= 1 && box.height <= 1) return false;
      return !el.closest("[aria-hidden='true'], [inert]");
    }

    function name(el: Element): string {
      const text = (el.getAttribute("aria-label") ?? el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
      const id = el.id ? `#${el.id}` : "";
      return `<${el.tagName.toLowerCase()}${id}> "${text}"`;
    }

    /** A link inside running text: its block has text of its own around it. */
    function inlineTextLink(el: Element): boolean {
      if (el.tagName !== "A" || getComputedStyle(el).display !== "inline") return false;
      const block = el.parentElement?.closest("p, li, dd, td, span, label, small, figcaption");
      if (!block) return false;
      const own = (block.textContent ?? "").replace(el.textContent ?? "", "").trim();
      return own.length > 0;
    }

    const overflow: string[] = [];
    const extra = document.documentElement.scrollWidth - window.innerWidth;
    if (extra > 1) overflow.push(`page is ${extra}px wider than the screen`);

    const targets: string[] = [];
    const controls = document.querySelectorAll(
      "a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=link]",
    );
    for (const el of Array.from(controls)) {
      if (!visible(el) || inlineTextLink(el)) continue;
      // A checkbox or radio is reached through its label; measure that.
      const input = el as HTMLInputElement;
      const target =
        el.tagName === "INPUT" && (input.type === "checkbox" || input.type === "radio")
          ? (input.labels?.[0] ?? el)
          : el;
      // A stretched link (`after:absolute after:inset-0`) is as big as the
      // card it covers: measure that, not its line of text.
      const after = getComputedStyle(target, "::after");
      const stretched = after.content !== "none" && after.position === "absolute";
      const box = (stretched ? (target as HTMLElement).offsetParent ?? target : target).getBoundingClientRect();
      const minHeight = mouse && el.tagName === "A" && inSiteFooter(el) ? MIN_FOOTER_ROW : MIN_TARGET;
      if (Math.round(box.width) < MIN_TARGET || Math.round(box.height) < minHeight) {
        targets.push(`${name(el)} is ${Math.round(box.width)}×${Math.round(box.height)}`);
      }
    }

    const smallText: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const seen = new Set<Element>();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      if (!el || seen.has(el) || !(node.textContent ?? "").trim()) continue;
      seen.add(el);
      if (["SCRIPT", "STYLE", "NOSCRIPT"].includes(el.tagName) || !visible(el)) continue;
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size < MIN_TEXT) smallText.push(`${name(el)} at ${size}px`);
    }

    const landmarks: string[] = [];
    const h1s = Array.from(document.querySelectorAll("h1")).filter(visible);
    const mains = Array.from(document.querySelectorAll("main, [role=main]")).filter(visible);
    if (h1s.length !== 1) landmarks.push(`${h1s.length} h1 (${h1s.map(name).join(", ")})`);
    if (mains.length !== 1) landmarks.push(`${mains.length} main`);

    const headings: string[] = [];
    let previous = 0;
    for (const h of Array.from(document.querySelectorAll("h1, h2, h3, h4, h5, h6")).filter(visible)) {
      const level = Number(h.tagName[1]);
      if (previous && level > previous + 1) headings.push(`h${previous} → ${name(h)}`);
      previous = level;
    }

    return { overflow, targets, smallText, landmarks, headings };
  });
}
