import { render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The admin app reports its crashes (A4 FSEC-6; owner, 26 December 2026), with
 * the site's code: fetched only where SENTRY_DSN is set, and cleaned of
 * customers' details before it leaves (`crash-report-privacy.test.ts`).
 */
const DSN = "https://abc@o1.ingest.de.sentry.io/1";
const sentry = vi.hoisted(() => ({ loaded: vi.fn(), init: vi.fn(), captureException: vi.fn() }));
vi.mock("@sentry/nextjs", () => {
  sentry.loaded();
  return { init: sentry.init, captureException: sentry.captureException, captureRouterTransitionStart: vi.fn() };
});

const SCREENS = {
  "a screen": () => import("../../admin/app/error"),
  "the whole app": () => import("../../admin/app/global-error"),
};

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe.each(Object.entries(SCREENS))("a crash in %s", (_name, load) => {
  it("is reported", async () => {
    vi.stubEnv("SENTRY_DSN", DSN);
    const { default: Screen } = await load();
    const error = new Error("it broke");
    render(<Screen error={error} reset={() => {}} />);
    await waitFor(() => expect(sentry.captureException).toHaveBeenCalledWith(error, undefined));
  });

  it("downloads nothing when reports go nowhere", async () => {
    vi.stubEnv("SENTRY_DSN", "");
    const { default: Screen } = await load();
    render(<Screen error={new Error("it broke")} reset={() => {}} />);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(sentry.loaded).not.toHaveBeenCalled();
  });
});

it("listens from the first page, once it is idle", async () => {
  vi.stubEnv("SENTRY_DSN", DSN);
  vi.stubGlobal("requestIdleCallback", (run: () => void) => (run(), 1));
  await import("../../admin/instrumentation-client");
  await waitFor(() => expect(sentry.init).toHaveBeenCalledTimes(1));
});

it.each([
  [DSN, "https://o1.ingest.de.sentry.io"],
  ["", null],
])("the browser may reach Sentry only when it is set (%j)", async (dsn, origin) => {
  vi.stubEnv("SITE_URL", "https://kuyashfarm.example");
  vi.stubEnv("SENTRY_DSN", dsn);
  const { default: config } = await import("../../admin/next.config");
  const csp = (await config.headers!())[0]!.headers.find((h) => h.key === "Content-Security-Policy")!.value;
  if (origin) expect(csp).toContain(origin);
  else expect(csp).not.toContain("sentry");
});
