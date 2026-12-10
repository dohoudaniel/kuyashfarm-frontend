import { describe, expect, it } from "vitest";

import { mapHref, whatsappHref } from "@kuyash/site-kit/lib/contact";

/**
 * WhatsApp and directions links (Phase 7, HN-2).
 *
 * wa.me wants the international number as bare digits: no +, no spaces, no
 * leading zero. A Nigerian number typed the local way (0803…) is converted to
 * 234803…, or the link opens a chat with nobody.
 */
describe("whatsappHref", () => {
  it.each([
    ["+2349028991521", "https://wa.me/2349028991521"],
    ["2349028991521", "https://wa.me/2349028991521"],
    ["09028991521", "https://wa.me/2349028991521"],
    ["+234 902 899 1521", "https://wa.me/2349028991521"],
  ])("%s → %s", (number, href) => {
    expect(whatsappHref(number)).toBe(href);
  });

  it.each(["", "   ", null, undefined])("is null for %j", (number) => {
    expect(whatsappHref(number)).toBeNull();
  });
});

describe("mapHref", () => {
  it("passes an https link through", () => {
    expect(mapHref("https://maps.google.com/?q=Uke+Karu")).toBe("https://maps.google.com/?q=Uke+Karu");
  });

  it.each(["", null, "http://maps.example.com", "javascript:alert(1)"])("is null for %j", (url) => {
    expect(mapHref(url)).toBeNull();
  });
});
