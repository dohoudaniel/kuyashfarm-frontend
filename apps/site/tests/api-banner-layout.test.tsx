import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The "Live data is unavailable" banner must not cover the navigation
 * (A1 section 8).
 *
 * The banner is `sticky top-0 z-[60]` in the page flow; the navbar is
 * `fixed top-0 z-40`. Both sat at the top of the viewport, and the banner,
 * on the higher layer, hid the top of the navbar — the logo and links on
 * desktop, the menu button on a phone — exactly when the visitor most needs
 * to get somewhere else.
 *
 * The fix: while it is shown, the banner publishes its height as
 * `--api-banner-h` on the root element, and the navbar sits that far down.
 */

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@kuyash/api/client", () => ({ apiHealthUrl: () => "http://api.test/health/" }));

const { ApiStatusBanner } = await import("@/components/layout/ApiStatusBanner");

const root = document.documentElement;

beforeEach(() => {
  root.style.removeProperty("--api-banner-h");
  // jsdom has no layout; give the banner a height.
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    height: 36,
  } as DOMRect);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the API-down banner and the navbar", () => {
  it("publishes its height while it is shown", async () => {
    render(<ApiStatusBanner initiallyDown />);
    await act(async () => {});

    expect(root.style.getPropertyValue("--api-banner-h")).toBe("36px");
  });

  it("publishes nothing when the API is up", async () => {
    render(<ApiStatusBanner initiallyDown={false} />);
    await act(async () => {});

    expect(root.style.getPropertyValue("--api-banner-h")).toBe("");
  });

  it("takes its height back when it goes away", async () => {
    const { unmount } = render(<ApiStatusBanner initiallyDown />);
    await act(async () => {});
    unmount();

    expect(root.style.getPropertyValue("--api-banner-h")).toBe("");
  });

  it("the navbar sits below it", () => {
    // Read from source: the navbar's position is a class string, and
    // rendering it here would need the whole auth and cart context for one
    // attribute.
    const navbar = readFileSync(join(process.cwd(), "components/layout/Navbar.tsx"), "utf8");
    expect(navbar).toMatch(/top-\[var\(--api-banner-h,0px\)\]/);
    expect(navbar).not.toMatch(/"fixed top-0 left-0 right-0/);
  });
});
