import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * DESIGN's prototype data layer must never come back.
 *
 * DESIGN (ejirocastro/kuyashfarm) is the visual source of this app, and its
 * pages arrive by merging. Its data layer was a prototype: a localStorage
 * cart and order history, a card-number form, a mock admin in
 * `lib/features/*`, a `SUPER_ADMIN` role, classes addressed by numeric id,
 * and photographs hotlinked from Unsplash. Every future merge from DESIGN can
 * reintroduce any of them without a conflict, so this reads the source tree
 * and fails if one appears. It reads the filesystem on purpose: the failure
 * is a file existing, which a mock cannot see.
 */

const ROOT = process.cwd();
const SOURCE_DIRS = ["app", "components", "lib", "../../packages/api", "../../packages/auth", "../../packages/theme", "../../packages/ui", "../../packages/site-kit", "../../packages/backoffice"];

function sourceFiles(): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(tsx?|mjs)$/.test(entry)) out.push(path);
    }
  };
  for (const dir of SOURCE_DIRS) walk(join(ROOT, dir));
  return out;
}

// The generated API types are skipped: they quote the backend's own docs,
// which describe the browser storage the frontend must *not* use.
const GENERATED = new Set(["../../packages/api/schema.d.ts"]);

const files = sourceFiles()
  .map((path) => ({ path: relative(ROOT, path), text: readFileSync(path, "utf8") }))
  .filter(({ path }) => !GENERATED.has(path));

function offenders(pattern: RegExp, allow: string[] = []): string[] {
  return files
    .filter(({ path, text }) => !allow.includes(path) && pattern.test(text))
    .map(({ path }) => path);
}

describe("no prototype data layer", () => {
  it("has no card-number form: Paystack collects card details, never this site", () => {
    // Code, not prose: two comments explain why the old card form was removed.
    expect(offenders(/cardNumber|card_number|["']cvv["']|\bcvv\s*[:=]/i)).toEqual([]);
  });

  it("has no SUPER_ADMIN role: the API's roles are CUSTOMER, STAFF and ADMIN", () => {
    expect(offenders(/SUPER_ADMIN/)).toEqual([]);
  });

  it("has no mock admin, inventory or distributor store", () => {
    expect(existsSync(join(ROOT, "lib", "features"))).toBe(false);
    expect(offenders(/@\/lib\/features\//)).toEqual([]);
  });

  it("has no mock student data", () => {
    expect(existsSync(join(ROOT, "lib", "data", "student.ts"))).toBe(false);
  });

  it("addresses academy classes by slug, as the API does", () => {
    expect(existsSync(join(ROOT, "app", "academy", "classes", "[id]"))).toBe(false);
    expect(offenders(/["'`]\/academy\/classes\/\d/)).toEqual([]);
  });

  it("serves photographs from this origin, not hotlinked from Unsplash", () => {
    // next.config.ts has no Unsplash pattern, so a hotlink fails in production
    // the moment it ships; see the comment on `images.remotePatterns`.
    expect(offenders(/images\.unsplash\.com/)).toEqual([]);
  });

  it("never waits on a timer to imitate a request or someone typing", () => {
    // DESIGN's forms awaited a 600–1500ms `setTimeout` and then reported
    // success; the chat widget held a typing indicator for a random second or
    // two. The allowed waits are the two pages Paystack returns people to, an
    // order's and a class booking's, which poll the API between real requests.
    expect(
      offenders(/new Promise\(\s*\(?\w*\)?\s*=>\s*setTimeout/, [
        "app/checkout/confirm/ConfirmClient.tsx",
        "app/academy/registrations/[reference]/RegistrationClient.tsx",
      ]),
    ).toEqual([]);
  });

  it("never misspells the registered name", () => {
    // A3 section 6 found three spellings. "Ltd" is the legal entity, so it is
    // allowed; the plural is not a name the business uses.
    expect(offenders(/Kuyash Integrated Farms\b/)).toEqual([]);
  });

  it("calls the business Kuyash Farms", () => {
    // Owner, 26 December 2026 (A4 UX-26, AUTH-33): the emails and the
    // authenticator said Kuyash Farms, the site the longer name. That one stays
    // on the About and legal pages, and with "Ltd", which is the company.
    const FULL_NAME = [
      "app/about/layout.tsx",
      "app/about/page.tsx",
      "app/terms/page.tsx",
      "app/privacy/page.tsx",
      "components/legal/LegalPage.tsx",
      "../../packages/site-kit/site-photos/places/about.ts",
    ];
    expect(offenders(/Kuyash Integrated Farm(?! Ltd)/, FULL_NAME)).toEqual([]);
  });

  it("uses localStorage only for opaque handles, never for business data", () => {
    // The cart session id, recently viewed slugs, and comments explaining why
    // something is *not* in localStorage. A new entry here needs a reason.
    const ALLOWED = [
      "../../packages/api/cart.ts",
      "../../packages/api/client.ts",
      "lib/recently-viewed.ts",
      "../../packages/auth/AuthContext.tsx",
      "../../packages/site-kit/store/useCartStore.ts",
      "../../packages/ui/utils.ts",
      "../../packages/api/guest-order.ts",
      "../../packages/api/catalogue.ts",
      "../../packages/api/auth.ts",
      "../../packages/api/applications.ts",
      "../../packages/api/academy.ts",
      "components/shop/RecentlyViewed.tsx",
      "components/layout/Navbar.tsx",
      "components/applications/ApplicationForm.tsx",
      "app/checkout/CheckoutClient.tsx",
      "app/become-distributor/page.tsx",
      "app/academy/classes/[slug]/ClassDetailClient.tsx",
      "app/shop/[category]/page.tsx",
      // The driver's run and the taps not sent yet, so the run works with no
      // signal (spec 23, SA-8 decision 3 and SA-8e decision 1, owner). Today's
      // run only; wiped at sign-out and when the day changes.
      "../../packages/backoffice/driver/offline.ts",
    ];
    expect(offenders(/localStorage/, ALLOWED)).toEqual([]);
    // An entry whose file no longer mentions localStorage is stale: it would
    // let the file start using it again unnoticed.
    const stale = ALLOWED.filter(
      (path) => !files.some((file) => file.path === path && /localStorage/.test(file.text)),
    );
    expect(stale).toEqual([]);
  });
});
