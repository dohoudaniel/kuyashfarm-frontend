import { readFileSync } from "node:fs";
import { join } from "node:path";

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The footer's wordmark (FW-1, owner request, 10 December 2026): a large
 * outlined "Kuyash" that fills with wheat as it scrolls into view and glows
 * under the pointer, after the footer of algorithmia-se.com.
 *
 * It is decoration: the footer already has a named link home, so the mark is
 * hidden from screen readers and is not a tab stop.
 */

let observed: ((entries: { isIntersecting: boolean }[]) => void) | null = null;
const disconnect = vi.fn();

beforeEach(() => {
  observed = null;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        observed = callback;
      }
      observe() {}
      unobserve() {}
      disconnect = disconnect;
      takeRecords() {
        return [];
      }
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const { FooterWordmark } = await import("@/components/layout/FooterWordmark");

function mark(): HTMLElement {
  return screen.getByText("Kuyash");
}

describe("the footer wordmark", () => {
  it("says Kuyash, hidden from screen readers and out of the tab order", () => {
    render(<FooterWordmark />);
    const el = mark();
    expect(el.closest("[aria-hidden='true']")).not.toBeNull();
    expect(el.closest("a, button, [tabindex]")).toBeNull();
    expect(el).toHaveAttribute("data-text", "Kuyash");
  });

  it("lights up once it scrolls into view, then stops watching", () => {
    render(<FooterWordmark />);
    expect(mark()).not.toHaveClass("is-lit");
    act(() => observed?.([{ isIntersecting: true }]));
    expect(mark()).toHaveClass("is-lit");
    expect(disconnect).toHaveBeenCalled();
  });

  it("moves the glow to the pointer", () => {
    render(<FooterWordmark />);
    const el = mark();
    el.getBoundingClientRect = () => ({ left: 100, top: 50, width: 400, height: 100 }) as DOMRect;
    fireEvent.pointerMove(el, { clientX: 300, clientY: 80 });
    expect(el.style.getPropertyValue("--gx")).toBe("200px");
    expect(el.style.getPropertyValue("--gy")).toBe("30px");
  });

  it("renders unlit first, so the server's HTML matches", () => {
    render(<FooterWordmark />);
    expect(mark()).not.toHaveClass("is-lit");
  });

  it("lights up straight after mounting without IntersectionObserver", async () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    render(<FooterWordmark />);
    await waitFor(() => expect(mark()).toHaveClass("is-lit"));
  });

  it("sits in the footer, above the bottom bar", () => {
    const footer = readFileSync(join(process.cwd(), "components", "layout", "Footer.tsx"), "utf8");
    expect(footer).toMatch(/<FooterWordmark \/>[\s\S]*Bottom Bar/);
  });

  it("styles with the theme's tokens, and gives up the motion under reduced motion", () => {
    const css = readFileSync(join(process.cwd(), "..", "..", "packages", "theme", "globals.css"), "utf8");
    const block = css.slice(css.indexOf(".footer-mark"));
    expect(block).toMatch(/var\(--color-wheat\)/);
    expect(block).toMatch(/prefers-reduced-motion: reduce[\s\S]*\.footer-mark/);
  });

  // Owner, 17 December 2026: "Let's reduce the size of the Kuyash". It was
  // clamp(3rem, 22vw, 18rem), nearly the full width of a wide screen.
  it("stays a modest size: at most 12vw, capped at 10rem", () => {
    const css = readFileSync(join(process.cwd(), "..", "..", "packages", "theme", "globals.css"), "utf8");
    const block = css.slice(css.indexOf(".footer-mark {"));
    const size = block.match(/font-size:\s*clamp\(([\d.]+)rem,\s*([\d.]+)vw,\s*([\d.]+)rem\)/);
    expect(size).not.toBeNull();
    const [, , preferred, max] = size!.map(Number);
    expect(preferred).toBeLessThanOrEqual(12);
    expect(max).toBeLessThanOrEqual(10);
  });
});
