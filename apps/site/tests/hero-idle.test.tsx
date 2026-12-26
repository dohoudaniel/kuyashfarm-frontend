import { Profiler } from "react";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The hero's slideshow does no work nobody can see (A4 FSEC-2).
 *
 * Its thin progress bar was moved by a timer that drew the whole hero again
 * twenty times a second, on every phone, even with the hero scrolled away.
 */

const { farmFacts } = await import("@/lib/facts");
const { Hero } = await import("@/components/sections/Hero");

let seen: ((visible: boolean) => void) | null = null;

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
  seen = null;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(private readonly callback: (entries: unknown[]) => void) {}
      observe(target: Element) {
        if (target.id === "home") seen = (visible) => this.callback([{ target, isIntersecting: visible }]);
      }
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    },
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const shown = () =>
  screen
    .getAllByRole("button", { name: /go to slide/i })
    .find((button) => button.getAttribute("aria-current") === "true")
    ?.getAttribute("aria-label");

const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe("the hero's slideshow", () => {
  it("is not drawn again while one slide is showing", () => {
    const drawn = vi.fn();
    render(
      <Profiler id="hero" onRender={drawn}>
        <Hero facts={farmFacts(null)} divisions={0} />
      </Profiler>,
    );
    wait(500);
    drawn.mockClear();
    wait(4000);
    expect(drawn).not.toHaveBeenCalled();
  });

  it("stops while it is scrolled away, and goes on when it is back", () => {
    render(<Hero facts={farmFacts(null)} divisions={0} />);
    expect(seen).not.toBeNull();

    act(() => seen!(false));
    wait(20_000);
    expect(shown()).toBe("Go to slide 1");

    act(() => seen!(true));
    wait(6100);
    expect(shown()).toBe("Go to slide 2");
  });

  it("stops while the tab is hidden", () => {
    render(<Hero facts={farmFacts(null)} divisions={0} />);
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    wait(20_000);
    expect(shown()).toBe("Go to slide 1");

    visibility.mockReturnValue("visible");
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    wait(6100);
    expect(shown()).toBe("Go to slide 2");
  });
});
