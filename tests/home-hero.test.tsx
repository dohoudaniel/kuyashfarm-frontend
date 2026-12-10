import { readFileSync } from "node:fs";
import { join } from "node:path";

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The home hero (HN-6, spec 19, spec 22): the slideshow with one fixed
 * heading, the original intro paragraph, and since spec 22 (owner decision,
 * 10 December 2026) DESIGN's slogans and stat strip again.
 *
 * HN-6 had removed both because they typed "56 Hectares" and "6 Divisions"
 * while other pages said "40-acre" and "seven businesses" (audit D-02). They
 * come back computed: the size from the farm facts, the divisions counted
 * from the division list, each left out when unknown.
 */

const { Hero, heroStats, heroTaglines } = await import("@/components/sections/Hero");
const { farmFacts } = await import("@/lib/facts");

const NO_FACTS = farmFacts(null);
const FACTS = farmFacts({
  farm_size_hectares: "56.00",
  area_in_use_hectares: "25.00",
  team_size: 65,
  screen_houses: 13,
  people_trained: 1200,
  certification: "NABTEB",
});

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
    render(<Hero facts={NO_FACTS} divisions={0} />);
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]!.textContent).toBe(SENTENCE);
  });

  it("follows the heading with the intro paragraph (spec 19, HI-2)", () => {
    render(<Hero facts={NO_FACTS} divisions={0} />);
    const intro = screen.getByText(INTRO);
    expect(intro.tagName).toBe("P");
  });

  it("keeps the whole heading plain white, with no gradient (owner decision)", () => {
    // Text over photographs must pass photo-contrast.spec.ts on every slide;
    // the old gold gradient on "farming" would not on the brighter ones.
    render(<Hero facts={NO_FACTS} divisions={0} />);
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.innerHTML).not.toMatch(/gradient|bg-clip-text|<br/);
  });

  it("keeps the same sentence on every slide", () => {
    render(<Hero facts={NO_FACTS} divisions={0} />);
    fireEvent.click(screen.getByRole("button", { name: "Go to slide 3" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(SENTENCE);
    act(() => vi.advanceTimersByTime(20_000));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(SENTENCE);
  });

  it("offers the market and the story, and nothing else (spec 22)", () => {
    render(<Hero facts={NO_FACTS} divisions={0} />);
    const links = screen.getAllByRole("link");
    expect(links.map((link) => [link.textContent?.trim(), link.getAttribute("href")])).toEqual([
      ["Explore products", "/market"],
      ["Our story", "#our-beginning"],
    ]);
  });

  it("still has the pause control", () => {
    render(<Hero facts={NO_FACTS} divisions={0} />);
    fireEvent.click(screen.getByRole("button", { name: /pause slideshow/i }));
    expect(screen.getByRole("button", { name: /play slideshow/i })).toBeInTheDocument();
  });

  it("counts the divisions in the slogan, and drops it without a count", () => {
    expect(heroTaglines(7)).toContain("7 divisions. One farm.");
    expect(heroTaglines(0)).toHaveLength(4);
    expect(heroTaglines(0).join(" ")).not.toMatch(/divisions/i);
  });

  it("keeps the slogans away from screen readers", () => {
    render(<Hero facts={FACTS} divisions={7} />);
    const slogan = screen.getByText("Growing better. Feeding tomorrow.");
    expect(slogan.closest("[aria-hidden]")).not.toBeNull();
  });

  it("shows the farm's size and divisions from data, as a description list", () => {
    expect(heroStats(FACTS, 7)).toEqual([
      { value: "56", label: "hectares" },
      { value: "7", label: "divisions" },
      { value: "Nasarawa", label: "State, Nigeria" },
    ]);
    render(<Hero facts={FACTS} divisions={7} />);
    const terms = screen.getAllByRole("term").map((t) => t.textContent);
    expect(terms).toEqual(["hectares", "divisions", "State, Nigeria"]);
  });

  it("shows no figure it does not have", () => {
    const { container } = render(<Hero facts={NO_FACTS} divisions={0} />);
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/hectares|divisions|ecosystem/i);
    expect(text).not.toMatch(/\d/);

    // No figure is typed into the component (opacity steps like "dark/65"
    // are Tailwind's, not the farm's).
    const source = readFileSync(join(process.cwd(), "components", "sections", "Hero.tsx"), "utf8");
    expect(source).not.toMatch(/(?<!\/)\b(56|65|13)\b|six divisions|seven divisions/i);
  });
});
