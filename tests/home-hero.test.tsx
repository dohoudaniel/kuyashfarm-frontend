import { readFileSync } from "node:fs";
import { join } from "node:path";

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The home hero (HN-6): the slideshow stays, with one fixed heading and two
 * actions in place of a tagline per slide, and no stat strip. Since spec 19
 * (owner decision, 9 December 2026) the heading is the original intro again,
 * with its paragraph.
 *
 * The strip said "56 Hectares" and "6 Divisions" while other pages said
 * "40-acre" and "seven businesses" (audit D-02); the five taglines repeated
 * that ("Six Divisions. One Ecosystem.").
 */

const { Hero } = await import("@/components/sections/Hero");

const SENTENCE = "The future of farming starts here.";
const INTRO =
  "Rooted in Nasarawa, Kuyash grows food with care, develops people through agriculture, and works to build a stronger future from the land.";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the home hero", () => {
  it("has one h1, the fixed sentence", () => {
    render(<Hero />);
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]!.textContent).toBe(SENTENCE);
  });

  it("follows the heading with the intro paragraph (spec 19, HI-2)", () => {
    render(<Hero />);
    const intro = screen.getByText(INTRO);
    expect(intro.tagName).toBe("P");
  });

  it("keeps the whole heading plain white, with no gradient (owner decision)", () => {
    // Text over photographs must pass photo-contrast.spec.ts on every slide;
    // the old gold gradient on "farming" would not on the brighter ones.
    render(<Hero />);
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.innerHTML).not.toMatch(/gradient|bg-clip-text|<br/);
  });

  it("keeps the same sentence on every slide", () => {
    render(<Hero />);
    fireEvent.click(screen.getByRole("button", { name: "Go to slide 3" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(SENTENCE);
    act(() => vi.advanceTimersByTime(20_000));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(SENTENCE);
  });

  it("offers the shop and bulk buying, and nothing else", () => {
    render(<Hero />);
    const links = screen.getAllByRole("link");
    expect(links.map((link) => [link.textContent?.trim(), link.getAttribute("href")])).toEqual([
      ["Shop fresh produce", "/categories"],
      ["Buy in bulk", "/become-wholesaler"],
    ]);
  });

  it("still has the pause control", () => {
    render(<Hero />);
    fireEvent.click(screen.getByRole("button", { name: /pause slideshow/i }));
    expect(screen.getByRole("button", { name: /play slideshow/i })).toBeInTheDocument();
  });

  it("shows no stat strip and no taglines", () => {
    const { container } = render(<Hero />);
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/hectares|divisions|ecosystem/i);
    // The only digits are none: slide buttons are labelled, not numbered.
    expect(text).not.toMatch(/\d/);

    const source = readFileSync(join(process.cwd(), "components", "sections", "Hero.tsx"), "utf8");
    expect(source).not.toMatch(/tagline/i);
  });
});
