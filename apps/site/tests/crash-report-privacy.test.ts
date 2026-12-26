import type { ErrorEvent } from "@sentry/nextjs";
import { describe, expect, it } from "vitest";

import { sentryOptions } from "@kuyash/config/observability/sentry";

/**
 * What a crash report may not say about a person.
 *
 * Sentry adds the page's address, the addresses asked for before the crash,
 * and what was clicked. Those hold a customer's name in the back office's
 * search, an order number, and on the site the token of a password reset.
 */
const options = sentryOptions({ SENTRY_DSN: "https://abc@o1.ingest.de.sentry.io/1" });

describe("a crash report", () => {
  const sent = JSON.stringify(
    options.beforeSend({
      type: undefined,
      message: "Could not email ada.okoro+farm@example.com about KF-20261226-00012 or KFA-261226-X7YZ",
      transaction: "/orders/KF-2026-00012",
      request: {
        url: "https://admin.kuyashfarm.com/users?search=Ada%20Okoro#row-3",
        query_string: "search=Ada%20Okoro",
        headers: { Referer: "https://kuyashfarm.com/reset-password?uid=Mg&token=c4z-secret", "User-Agent": "Phone" },
        cookies: { kuyash: "secret-cookie" },
      },
      user: { email: "ada.okoro@example.com", ip_address: "1.2.3.4" },
      exception: {
        values: [
          {
            type: "ApiError",
            value: "GET https://api.kuyashfarm.com/api/v1/staff/orders/KF-2026-00012/?email=ada%40example.com failed",
            stacktrace: { frames: [{ filename: "/_next/static/chunks/0abc12.js", lineno: 1, colno: 42 }] },
          },
        ],
      },
      breadcrumbs: [
        { category: "fetch", data: { url: "/api/v1/staff/users/7f9c2ba4/?search=Ada", method: "GET", status_code: 500 } },
        { category: "navigation", data: { from: "/users?search=Ada", to: "/orders/KF-2026-00012" } },
      ],
    } as ErrorEvent),
  );

  it.each(["Ada", "ada", "secret", "KF-2026", "X7YZ", "7f9c2ba4", "1.2.3.4", "example.com", "Mg&"])("never holds %j", (private_) => {
    expect(sent).not.toContain(private_);
  });

  it("still says where it broke, and in which screen", () => {
    expect(sent).toContain("/_next/static/chunks/0abc12.js");
    expect(sent).toContain("https://admin.kuyashfarm.com/users");
    expect(sent).toContain("/api/v1/staff/orders/[reference]/");
    expect(sent).toContain('"transaction":"/orders/[reference]"');
    expect(sent).toContain("ApiError");
    expect(sent).toContain("Phone");
  });
});

it("a timing sample is cleaned the same way", () => {
  const sent = JSON.stringify(
    options.beforeSendTransaction({
      type: "transaction",
      transaction: "/orders/KF-2026-00012",
      request: { url: "https://kuyashfarm.com/verify-email?token=c4z-secret" },
      contexts: { trace: { trace_id: "a1", span_id: "b2", data: { "url.full": "https://kuyashfarm.com/verify-email?token=c4z-secret" } } },
      spans: [{ span_id: "b3", trace_id: "a1", start_timestamp: 1, description: "GET /api/v1/orders/KF-2026-00012/?email=ada@example.com", data: {} }],
    } as never),
  );
  for (const private_ of ["secret", "KF-2026", "ada@"]) expect(sent).not.toContain(private_);
  expect(sent).toContain('"trace_id":"a1"');
});

it("what was clicked and what was logged are left out: both can name a customer", () => {
  expect(options.beforeBreadcrumb({ category: "ui.click", message: 'button[aria-label="Open Ada Okoro"]' })).toBeNull();
  expect(options.beforeBreadcrumb({ category: "console", message: "Ada" })).toBeNull();
  expect(options.beforeBreadcrumb({ category: "navigation", data: { to: "/orders" } })).not.toBeNull();
});
