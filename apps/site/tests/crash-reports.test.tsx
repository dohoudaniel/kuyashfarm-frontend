import { render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Every crash screen reports its crash (A4 FSEC-6), and the reporting code is
 * downloaded only where reports go somewhere (A4 FSEC-3).
 *
 * Only the outermost screens reported. A crash in checkout, an order, the
 * profile, the shop, the blog or the academy was caught by the section's own
 * screen, which wrote it to the visitor's console and nowhere else.
 */

const sentry = vi.hoisted(() => ({
  loaded: vi.fn(),
  init: vi.fn(),
  captureException: vi.fn(),
  captureRouterTransitionStart: vi.fn(),
}));
vi.mock("@sentry/nextjs", () => {
  sentry.loaded();
  return {
    init: sentry.init,
    captureException: sentry.captureException,
    captureRouterTransitionStart: sentry.captureRouterTransitionStart,
  };
});
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const SCREENS = import.meta.glob("../app/**/error.tsx") as Record<
  string,
  () => Promise<{ default: React.ComponentType<{ error: Error; reset: () => void }> }>
>;

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("a crash", () => {
  it("has a screen in every section this checks", () => {
    expect(Object.keys(SCREENS).length).toBeGreaterThanOrEqual(9);
  });

  it.each(Object.keys(SCREENS))("is reported by %s", async (path) => {
    vi.stubEnv("SENTRY_DSN", "https://abc@o1.ingest.de.sentry.io/1");
    const { default: Screen } = await SCREENS[path]!();
    const error = new Error("it broke");
    render(<Screen error={error} reset={() => {}} />);
    await waitFor(() => expect(sentry.captureException).toHaveBeenCalledWith(error, undefined));
    expect(sentry.captureException).toHaveBeenCalledTimes(1);
  });

  it("is reported by the boundary around the whole app", async () => {
    vi.stubEnv("SENTRY_DSN", "https://abc@o1.ingest.de.sentry.io/1");
    const { ErrorBoundary } = await import("@/components/ErrorBoundary");
    const error = new Error("it broke");
    const Broken = () => {
      throw error;
    };
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    await waitFor(() => expect(sentry.captureException).toHaveBeenCalledWith(error, expect.anything()));
  });
});

describe("the reporting code", () => {
  it("is never downloaded when reports go nowhere", async () => {
    vi.stubEnv("SENTRY_DSN", "");
    const { reportCrash } = await import("@/lib/observability/browser");
    await import("../instrumentation-client");
    window.dispatchEvent(new Event("load"));
    reportCrash(new Error("it broke"));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(sentry.loaded).not.toHaveBeenCalled();
  });

  it("starts once the page is idle, and reports what broke before that", async () => {
    vi.stubEnv("SENTRY_DSN", "https://abc@o1.ingest.de.sentry.io/1");
    let idle = () => {};
    vi.stubGlobal("requestIdleCallback", (run: () => void) => {
      idle = run;
      return 1;
    });
    await import("../instrumentation-client");
    expect(sentry.init).not.toHaveBeenCalled();

    const early = new Error("before it was ready");
    window.dispatchEvent(new ErrorEvent("error", { error: early }));
    idle();
    await waitFor(() => expect(sentry.init).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(sentry.captureException).toHaveBeenCalledWith(early, undefined));

    // From here Sentry's own handlers listen: not reported twice.
    // (Heard here, so that the test runner does not take it for a real one.)
    const heard = vi.fn();
    window.addEventListener("error", heard);
    window.dispatchEvent(new ErrorEvent("error", { error: new Error("later") }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    window.removeEventListener("error", heard);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(sentry.captureException).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
