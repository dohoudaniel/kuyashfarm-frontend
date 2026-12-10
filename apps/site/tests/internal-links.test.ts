import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A link to a page on this site is a `next/link` `Link`, not a bare `<a>`
 * (CL-2). A bare anchor reloads the whole app: the cart, the session and the
 * page's data are fetched again, which on a slow phone is seconds of blank
 * screen. Links to other sites, `mailto:` and `tel:` stay plain anchors.
 */

const ROOT = join(__dirname, "..");

function files(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) found.push(...files(path));
    else if (/\.(tsx|jsx)$/.test(entry)) found.push(path);
  }
  return found;
}

// An `<a` whose href is a literal or template path starting with a single "/".
const BARE_INTERNAL_ANCHOR = /<a\b[^>]*?\shref=\{?["'`]\/(?![/\\])/;

describe("links inside the site (CL-2)", () => {
  it("uses Link, not a bare <a>, for every path on this site", () => {
    const offenders = ["app", "components", "../../packages/ui", "../../packages/site-kit", "../../packages/backoffice"]
      .flatMap((dir) => files(join(ROOT, dir)))
      .filter((path) => BARE_INTERNAL_ANCHOR.test(readFileSync(path, "utf8")))
      .map((path) => relative(ROOT, path));
    expect(offenders).toEqual([]);
  });

  it("catches the shapes it is meant to, and leaves other sites alone", () => {
    expect(BARE_INTERNAL_ANCHOR.test('<a\n  href="/academy"\n  className="x"\n>')).toBe(true);
    expect(BARE_INTERNAL_ANCHOR.test("<a href={`/orders/${n}`}>")).toBe(true);
    expect(BARE_INTERNAL_ANCHOR.test('<a href="https://wa.me/234">')).toBe(false);
    expect(BARE_INTERNAL_ANCHOR.test('<a href="//evil.example">')).toBe(false);
    expect(BARE_INTERNAL_ANCHOR.test('<a href="mailto:hi@example.com">')).toBe(false);
    expect(BARE_INTERNAL_ANCHOR.test('<Link href="/academy">')).toBe(false);
  });
});
