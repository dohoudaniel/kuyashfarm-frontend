import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The homepage hero changes slide every six seconds (A3 §7; WCAG 2.2.2
 * Pause, Stop, Hide, level A).
 *
 * Content that moves on its own for more than five seconds, beside other
 * content, needs a way to pause it. The hero had none, and kept rotating for
 * visitors whose system asks for reduced motion: the site's CSS and Framer
 * Motion honour that setting, but this timer did not.
 */

const { farmFacts } = await import("@/lib/facts");
const { Hero } = await import("@/components/sections/Hero");

function mockReducedMotion(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: reduce && query.includes("prefers-reduced-motion"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      onchange: null,
      dispatchEvent: vi.fn(),
    })),
  );
}

function shownSlide(): string | null {
  const current = screen.getAllByRole("button", { name: /go to slide/i }).find((b) => b.getAttribute("aria-current") === "true");
  return current?.getAttribute("aria-label") ?? null;
}

beforeEach(() => {
  vi.useFakeTimers();
  mockReducedMotion(false);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the hero slideshow", () => {
  it("says which slide is showing, and moves on by itself", () => {
    render(<Hero facts={farmFacts(null)} divisions={0} />);
    expect(shownSlide()).toBe("Go to slide 1");

    act(() => vi.advanceTimersByTime(6100));
    expect(shownSlide()).toBe("Go to slide 2");
  });

  it("can be paused, and resumed", () => {
    render(<Hero facts={farmFacts(null)} divisions={0} />);

    fireEvent.click(screen.getByRole("button", { name: /pause slideshow/i }));
    act(() => vi.advanceTimersByTime(20_000));
    expect(shownSlide()).toBe("Go to slide 1");

    fireEvent.click(screen.getByRole("button", { name: /play slideshow/i }));
    act(() => vi.advanceTimersByTime(6100));
    expect(shownSlide()).toBe("Go to slide 2");
  });

  it("stays still for a visitor who asks for reduced motion", () => {
    mockReducedMotion(true);
    render(<Hero facts={farmFacts(null)} divisions={0} />);

    act(() => vi.advanceTimersByTime(20_000));
    expect(shownSlide()).toBe("Go to slide 1");
    expect(screen.getByRole("button", { name: /play slideshow/i })).toBeInTheDocument();
  });

  it("does not start again when a paused visitor picks a slide", () => {
    render(<Hero facts={farmFacts(null)} divisions={0} />);
    fireEvent.click(screen.getByRole("button", { name: /pause slideshow/i }));
    fireEvent.click(screen.getByRole("button", { name: "Go to slide 3" }));

    act(() => vi.advanceTimersByTime(20_000));
    expect(shownSlide()).toBe("Go to slide 3");
  });
});
