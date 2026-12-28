import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

/**
 * The cookie page says everything stored in the browser is listed on it
 * (launch checklist, section G: every statement matches what the system does).
 *
 * It left out three things the site stores. So this reads the source for every
 * name the site stores something under, and each must be known here with the
 * words the page describes it by: storing something new fails until the page
 * says so.
 */

const CookiesPage = (await import("@/app/cookies/page")).default;

/** What is stored, by the name it is stored under, and how the page puts it. */
const LISTED: Record<string, RegExp> = {
  kuyash_cart_session: /a cart identifier/i,
  kuyash_guest_order: /a guest order or booking reference/i,
  kuyash_guest_registration: /a guest order or booking reference/i,
  kuyash_oauth_state: /a google sign-in check/i,
  kuyash_pending_payment: /an unpaid order.s number/i,
  kuyash_recently_viewed: /products you looked at recently/i,
  kuyash_signing_out: /a signing-out note/i,
};

/** Set by the API, so not in this repository: `accounts/views.py`, `accounts/devices.py`. */
const API_COOKIES: Record<string, RegExp> = {
  refresh_token: /a sign-in cookie/i,
  kuyash_session: /a signed-in marker/i,
  kuyash_device: /a device cookie/i,
  kuyash_sign_up: /a sign-up cookie/i,
};

/** The driver's round is a separate app, for staff, and is not public. */
const NOT_THE_PUBLIC_SITE = /packages\/backoffice\//;

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (["node_modules", ".next", "tests", "e2e"].includes(entry.name)) return [];
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

function storedNames(): string[] {
  const names = new Set<string>();
  for (const path of [...sources("."), ...sources("../../packages")]) {
    if (NOT_THE_PUBLIC_SITE.test(path)) continue;
    const text = readFileSync(path, "utf8");
    for (const [, name] of text.matchAll(/(?:local|session)Storage\s*\.setItem\(\s*([^,\s]+)/g)) {
      const literal = /^["'`](.+)["'`]$/.exec(name)?.[1];
      const constant = new RegExp(`const ${name}\\b[^=]*=\\s*["'\`]([^"'\`]+)["'\`]`).exec(text)?.[1];
      names.add(literal ?? constant ?? `${path}: ${name}`);
    }
  }
  return [...names].sort();
}

afterEach(cleanup);

describe("the cookie page lists everything", () => {
  it("the site stores nothing this test does not know about", () => {
    expect(storedNames()).toEqual(Object.keys(LISTED).sort());
  });

  it.each(Object.entries({ ...LISTED, ...API_COOKIES }))("%s is on the page", (_name, words) => {
    const { container } = render(<CookiesPage />);
    expect(container.textContent).toMatch(words);
  });
});
