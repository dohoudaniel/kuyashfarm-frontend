import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { ADMIN_NAV } from "@kuyash/backoffice/nav";

/**
 * Every screen of the admin app names itself in the browser's tab, in the
 * menu's own words. Fourteen of them all read "Back office | Kuyash", so
 * several open tabs, the history and a screen reader could not tell them
 * apart (WCAG 2.4.2; the admin app's browser run, 26 December 2026).
 */

const APP = resolve(__dirname, "../../admin/app");
const screens = ADMIN_NAV.flatMap((group) => group.items)
  .map(({ href, label }) => ({ href, label, file: resolve(APP, `.${href}`, "page.tsx") }))
  // Delivery has no page while the driver app is suspended.
  .filter(({ file }) => existsSync(file));

describe("the admin app's tab titles", () => {
  it("covers the menu", () => expect(screens.length).toBeGreaterThan(15));

  it.each(screens)("$href says $label", async ({ file, label }) => {
    const page = (await import(/* @vite-ignore */ file)) as { metadata?: { title?: unknown } };
    // The layout's ending does not reach the page beside it, so "/" is in full.
    const expected = file === resolve(APP, "page.tsx") ? { absolute: `${label} | Kuyash back office` } : label;
    expect(page.metadata?.title).toEqual(expected);
  });
});
