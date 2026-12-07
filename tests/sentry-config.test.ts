/**
 * Frontend error tracking (Phase 2 task 5; launch checklist C/D).
 *
 * Sentry must do nothing until a DSN is configured, must never send personal
 * data, and the Content-Security-Policy must let the browser reach Sentry's
 * ingest host — and only that host — when it is configured. A CSP that blocks
 * the report is the silent version of having no error tracking at all.
 */
import { describe, expect, it } from "vitest";

import { sentryConnectOrigin, sentryOptions } from "@/lib/observability/sentry";

const DSN = "https://abc123@o4507.ingest.de.sentry.io/4508";

describe("sentryOptions", () => {
  it("is disabled without a DSN", () => {
    const options = sentryOptions({});

    expect(options.enabled).toBe(false);
    expect(options.dsn).toBeUndefined();
  });

  it("is enabled with a DSN, tagged with the environment, and sends no PII", () => {
    const options = sentryOptions({
      NEXT_PUBLIC_SENTRY_DSN: DSN,
      NEXT_PUBLIC_SENTRY_ENVIRONMENT: "staging",
    });

    expect(options.enabled).toBe(true);
    expect(options.dsn).toBe(DSN);
    expect(options.environment).toBe("staging");
    expect(options.sendDefaultPii).toBe(false);
  });

  it("defaults the environment to production", () => {
    expect(sentryOptions({ NEXT_PUBLIC_SENTRY_DSN: DSN }).environment).toBe("production");
  });
});

describe("sentryConnectOrigin", () => {
  it("is the DSN's ingest origin", () => {
    expect(sentryConnectOrigin(DSN)).toBe("https://o4507.ingest.de.sentry.io");
  });

  it("is empty without a DSN or with a malformed one", () => {
    expect(sentryConnectOrigin(undefined)).toBe("");
    expect(sentryConnectOrigin("not a url")).toBe("");
  });
});

describe("the Content-Security-Policy", () => {
  async function connectSrc(): Promise<string> {
    const { default: config } = await import("../next.config");
    const rules = await config.headers!();
    const csp = rules[0].headers.find((h) => h.key === "Content-Security-Policy")!.value;
    return csp.split("; ").find((d) => d.startsWith("connect-src"))!;
  }

  it("lets the browser reach Sentry's ingest host when a DSN is set", async () => {
    const before = process.env.NEXT_PUBLIC_SENTRY_DSN;
    process.env.NEXT_PUBLIC_SENTRY_DSN = DSN;
    try {
      expect(await connectSrc()).toContain("https://o4507.ingest.de.sentry.io");
    } finally {
      process.env.NEXT_PUBLIC_SENTRY_DSN = before;
    }
  });

  it("adds nothing when there is no DSN", async () => {
    const before = process.env.NEXT_PUBLIC_SENTRY_DSN;
    delete process.env.NEXT_PUBLIC_SENTRY_DSN;
    try {
      expect(await connectSrc()).not.toContain("sentry");
    } finally {
      if (before !== undefined) process.env.NEXT_PUBLIC_SENTRY_DSN = before;
    }
  });
});
