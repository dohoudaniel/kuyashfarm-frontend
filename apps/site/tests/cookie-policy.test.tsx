import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

/**
 * The cookie and privacy pages list every cookie the site sets (Phase 5).
 *
 * Signing in now sets a device cookie (backend `accounts/devices.py`,
 * `kuyash_device`): a random value, kept a year, that lets the API tell a
 * new browser from a known one and email the owner about a sign-in from a
 * new one. The API keeps only a keyed hash of it. A cookie policy that
 * omits a cookie the site sets is wrong on a point regulators check, so the
 * pages say so, as fact only (no new legal wording).
 */

const CookiesPage = (await import("@/app/cookies/page")).default;
const PrivacyPage = (await import("@/app/privacy/page")).default;

describe("everything else the site stores", () => {
  // Found while checking the launch checklist: the page said everything was
  // listed, but these three were not.
  it("lists the signed-in marker, recently viewed products and the Google sign-in check", () => {
    render(<CookiesPage />);
    expect(screen.getByText(/a signed-in marker/i)).toBeInTheDocument();
    expect(screen.getByText(/products you looked at recently/i)).toBeInTheDocument();
    expect(screen.getByText(/a google sign-in check/i)).toBeInTheDocument();
  });
});

describe("the device cookie", () => {
  it("is listed on the cookie policy", () => {
    render(<CookiesPage />);
    expect(screen.getByText(/a device cookie/i)).toBeInTheDocument();
    expect(screen.getByText(/signed in from a new one/i)).toBeInTheDocument();
  });

  it("is explained where the privacy page describes the session", () => {
    render(<PrivacyPage />);
    expect(screen.getByText(/which browsers you have signed in from/i)).toBeInTheDocument();
  });
});

describe("nothing listed that the site does not store", () => {
  // The page listed "a copy of your basket" kept in the browser as a cache.
  // The basket store has not been persisted since the cart moved to the
  // server (packages/site-kit/store/useCartStore.ts uses no persistence); only the basket
  // identifier is kept. Listing storage that does not exist is as wrong as
  // omitting storage that does.
  it("does not claim a stored copy of the basket", () => {
    render(<CookiesPage />);
    expect(screen.queryByText(/a copy of your (basket|cart)/i)).not.toBeInTheDocument();
    expect(screen.getByText(/a cart identifier/i)).toBeInTheDocument();
  });

  it("the basket store really is not persisted", async () => {
    const source = (await import("node:fs")).readFileSync("../../packages/site-kit/store/useCartStore.ts", "utf8");
    expect(source).not.toMatch(/zustand\/middleware|persist\(/);
  });
});

