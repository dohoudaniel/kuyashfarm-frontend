import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * On a slow connection the hero's later slides wait for the page (launch
 * checklist F, slow 3G; Phase 5).
 *
 * Only the first slide is visible on arrival, but all four slide images were
 * downloaded at once: they are full-size layers in view, merely transparent,
 * so lazy loading treats them as visible. On a slow 3G profile that was
 * about 250 KB of a 760 KB first visit, competing with the scripts the page
 * needs before it answers a tap (measured: interactive at 19.9 s).
 *
 * Now slides 2-4 are mounted when the page has finished loading, and the
 * slideshow starts moving only then. A slide picked by hand before that is
 * mounted at once.
 */

const { farmFacts } = await import("@/lib/facts");
const { Hero } = await import("@/components/sections/Hero");

let readyState: DocumentReadyState;

function slideImages(): number {
  return document.querySelectorAll("section#home img").length;
}

function shownSlide(): string | null {
  const current = screen
    .getAllByRole("button", { name: /go to slide/i })
    .find((b) => b.getAttribute("aria-current") === "true");
  return current?.getAttribute("aria-label") ?? null;
}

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
  readyState = "interactive";
  vi.spyOn(document, "readyState", "get").mockImplementation(() => readyState);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function finishLoading() {
  readyState = "complete";
  act(() => {
    window.dispatchEvent(new Event("load"));
  });
}

describe("before the page has loaded", () => {
  it("fetches only the first slide's image", () => {
    render(<Hero facts={farmFacts(null)} divisions={0} />);
    expect(slideImages()).toBe(1);
  });

  it("does not move on to a slide it has not fetched", () => {
    render(<Hero facts={farmFacts(null)} divisions={0} />);
    act(() => vi.advanceTimersByTime(20_000));
    expect(shownSlide()).toBe("Go to slide 1");
  });

  it("still shows a slide picked by hand", () => {
    render(<Hero facts={farmFacts(null)} divisions={0} />);
    fireEvent.click(screen.getByRole("button", { name: "Go to slide 3" }));
    expect(shownSlide()).toBe("Go to slide 3");
    expect(slideImages()).toBe(2);

    // Picking one does not start the slideshow early.
    act(() => vi.advanceTimersByTime(20_000));
    expect(shownSlide()).toBe("Go to slide 3");
  });
});

describe("once the page has loaded", () => {
  it("fetches the rest and starts the slideshow", () => {
    render(<Hero facts={farmFacts(null)} divisions={0} />);
    finishLoading();

    expect(slideImages()).toBeGreaterThan(1);
    act(() => vi.advanceTimersByTime(6100));
    expect(shownSlide()).toBe("Go to slide 2");
  });

  // A4 FSEC-13: a visitor who scrolls on paid for five photographs to see one.
  it("fetches each slide while the one before it shows, and keeps those it has", () => {
    render(<Hero facts={farmFacts(null)} divisions={0} />);
    finishLoading();
    expect(slideImages()).toBe(2);

    act(() => vi.advanceTimersByTime(6100));
    expect(slideImages()).toBe(3);
    for (let slide = 0; slide < 4; slide++) act(() => vi.advanceTimersByTime(6000));
    expect(slideImages()).toBe(5);
  });

  it("fetches nothing ahead for a visitor who has paused it", () => {
    render(<Hero facts={farmFacts(null)} divisions={0} />);
    fireEvent.click(screen.getByRole("button", { name: /pause slideshow/i }));
    finishLoading();
    expect(slideImages()).toBe(1);
  });
});
