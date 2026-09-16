/**
 * Error reporting: that failures reach Sentry, and what must never go with them.
 *
 * Every error boundary used to `console.error` in the visitor's own browser
 * while telling them "Our team has been notified". These pin the replacement:
 *
 *  1. **Reports actually leave.** A caught error is sent, tagged with the API
 *     request ID that finds the backend's log lines for the same failure.
 *  2. **Nothing sensitive leaves with them.** Several URLs on this site are
 *     credentials — a verification link now signs its holder in — and Sentry
 *     records the page URL by default.
 *  3. **The page tells the truth.** A reference appears only when there is
 *     something real to quote, and nobody is told a team was notified.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const captureException = vi.fn();
vi.mock("@sentry/nextjs", () => ({
  captureException: (...args: unknown[]) => captureException(...args),
}));

import { ApiClient, ApiError } from "@/lib/api/client";
import { redact, redactStructure } from "@/lib/monitoring/redaction";
import { scrubBreadcrumb, scrubEvent, sentryOptions } from "@/lib/monitoring/options";
import { eventIdFor, referenceFor } from "@/lib/monitoring/report";
import RootError from "@/app/error";
import GlobalError from "@/app/global-error";

const DSN = "https://0123456789abcdef0123456789abcdef@o123456.ingest.sentry.io/1234567";
const JWT = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dBjftJeZ4CVPmB92K27uhbUJU1p1r";

beforeEach(() => {
  captureException.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("redaction", () => {
  it("masks email addresses to the first character and the domain", () => {
    expect(redact("to=ada.okafor@gmail.com failed")).toBe("to=a***@gmail.com failed");
  });

  it("removes bearer tokens", () => {
    expect(redact(`Bearer ${JWT}`)).not.toContain(JWT);
  });

  it.each([
    "/verify-email?uid=MTIz&token=cxyz-abc123",
    "/reset-password?uid=MTIz&token=cxyz-abc123",
    "/newsletter/confirm?t=secret-token-value",
    "/orders/KF-20260915-00042?email=ada%40gmail.com",
  ])("strips the credential from %s", (url) => {
    const scrubbed = redact(url);
    expect(scrubbed).not.toMatch(/cxyz-abc123|secret-token-value|ada%40gmail\.com|MTIz/);
    expect(scrubbed).toContain("[redacted]");
  });

  it("leaves ordinary parameters alone, because an unreadable report is useless too", () => {
    expect(redact("/shop/fruits?page=2&sort=price")).toBe("/shop/fruits?page=2&sort=price");
  });

  it("is idempotent, so scrubbing twice changes nothing", () => {
    const once = redact(`ada@gmail.com ${JWT}`);
    expect(redact(once)).toBe(once);
  });

  it("walks nested structures without touching non-strings", () => {
    const scrubbed = redactStructure({ a: ["x@y.com", 3, null], b: { c: true } });
    expect(scrubbed).toEqual({ a: ["x***@y.com", 3, null], b: { c: true } });
  });
});

describe("what a Sentry event may carry", () => {
  it("scrubs the page URL, exception text and breadcrumbs", () => {
    const event = scrubEvent({
      type: undefined,
      request: { url: "https://kuyashfarmsmvp.vercel.app/verify-email?uid=MTIz&token=live-token" },
      exception: { values: [{ type: "ApiError", value: "No order for chioma@yahoo.com" }] },
      breadcrumbs: [{ category: "navigation", data: { to: "/orders/KF-1?email=ada@gmail.com" } }],
    });

    const serialised = JSON.stringify(event);
    expect(serialised).not.toContain("live-token");
    expect(serialised).not.toContain("chioma@yahoo.com");
    expect(serialised).not.toContain("ada@gmail.com");
  });

  it("scrubs a breadcrumb before it is even stored", () => {
    const crumb = scrubBreadcrumb({ category: "fetch", data: { url: `/api?access_token=${JWT}` } });
    expect(JSON.stringify(crumb)).not.toContain(JWT);
  });

  it("is off without a DSN, and never sends default PII", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
    const options = sentryOptions();

    expect(options.enabled).toBe(false);
    expect(options.sendDefaultPii).toBe(false);
    expect(options.beforeSend).toBe(scrubEvent);
    expect(options.beforeBreadcrumb).toBe(scrubBreadcrumb);
  });

  it("leaves tracing genuinely off — any defined rate, even 0, switches it on", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    const options = sentryOptions();

    expect(options.enabled).toBe(true);
    expect("tracesSampleRate" in options).toBe(false);
    expect("tracesSampler" in options).toBe(false);
  });
});

describe("the API request ID", () => {
  function failing(headers: Headers | undefined) {
    return {
      ok: false,
      status: 500,
      headers,
      json: async () => ({ success: false, message: "Boom", data: null, errors: [] }),
    } as unknown as Response;
  }

  it("is carried on the ApiError, so a report can find the backend's logs", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(failing(new Headers({ "X-Request-ID": "req-abc123456" }))));
    const client = new ApiClient("http://api.test/api/v1");

    const error = await client.get("/orders/").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).requestId).toBe("req-abc123456");
  });

  it("is simply absent — never a crash — when headers are unreadable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(failing(undefined)));
    const client = new ApiClient("http://api.test/api/v1");

    const error = await client.get("/orders/").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).requestId).toBeUndefined();
  });
});

describe("error boundaries", () => {
  const reset = () => {};

  it("no longer claims that anybody was notified", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
    render(<RootError error={new Error("boom")} reset={reset} />);

    expect(screen.queryByText(/notified/i)).not.toBeInTheDocument();
  });

  it("reports the caught error with the API request ID as a tag", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    const error = new ApiError("Server error", 500, {}, "req-abc123456");

    render(<RootError error={error} reset={reset} />);

    expect(captureException).toHaveBeenCalledTimes(1);
    const [reported, hint] = captureException.mock.calls[0];
    expect(reported).toBe(error);
    expect(hint.event_id).toBe(eventIdFor(error));
    expect(hint.captureContext.tags).toMatchObject({
      boundary: "root",
      request_id: "req-abc123456",
      http_status: "500",
    });
  });

  it("shows the Sentry event ID as the reference, matching what was sent", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    const error = new Error("boom");

    render(<RootError error={error} reset={reset} />);

    expect(screen.getByText(eventIdFor(error).slice(0, 12))).toBeInTheDocument();
  });

  it("reports once, not on every re-render of the same error", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    const error = new Error("boom");

    const { rerender } = render(<RootError error={error} reset={reset} />);
    rerender(<RootError error={error} reset={reset} />);

    expect(captureException).toHaveBeenCalledTimes(1);
  });

  it("falls back to the API request ID when reporting is off", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
    const error = new ApiError("Server error", 500, {}, "req-abc123456789");

    render(<RootError error={error} reset={reset} />);

    expect(captureException).not.toHaveBeenCalled();
    expect(screen.getByText("req-abc12345")).toBeInTheDocument();
  });

  it("shows no reference at all when there is nothing real to quote", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");

    render(<RootError error={new Error("boom")} reset={reset} />);

    expect(screen.queryByText(/quote reference/i)).not.toBeInTheDocument();
  });

  it("gives each distinct error its own stable ID", () => {
    const first = new Error("a");
    const second = new Error("b");

    expect(eventIdFor(first)).toBe(eventIdFor(first));
    expect(eventIdFor(first)).not.toBe(eventIdFor(second));
    expect(eventIdFor(first)).toMatch(/^[0-9a-f]{32}$/);
  });

  it("uses Next's server digest when that is all there is", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
    const error = Object.assign(new Error("server render failed"), { digest: "2338490123" });

    expect(referenceFor(error)).toBe("2338490123");
  });
});

describe("the global boundary", () => {
  it("renders without the root layout and still reports", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    // global-error brings its own <html>; React warns about nesting it inside
    // the test container, which is expected here and not the thing under test.
    const error = new Error("layout exploded");

    render(<GlobalError error={error} retry={() => {}} />);

    expect(screen.getByText(/something went wrong/i)).toBeInTheDocument();
    expect(captureException).toHaveBeenCalledTimes(1);
    expect(captureException.mock.calls[0][1].captureContext.tags.boundary).toBe("global");
  });
});
