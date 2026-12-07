import { test, expect } from "@playwright/test";

/**
 * Real HTTP status codes for missing content (audit F4).
 *
 * A soft 404 looks exactly like a real one in a browser: same not-found page,
 * same text. Only the status line differs, so these read it directly. Both a
 * browser's and Googlebot's user agent, because Next blocks on metadata for
 * some crawlers and the two can render differently.
 *
 * Needs the e2e seed data (`seed_catalogue`): `fruits` and `bananas` exist.
 */

const AGENTS = {
  browser: undefined,
  googlebot: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
};

for (const [name, userAgent] of Object.entries(AGENTS)) {
  test.describe(`status codes (${name})`, () => {
    const headers = userAgent ? { "User-Agent": userAgent } : undefined;

    for (const path of ["/shop/fruits/does-not-exist", "/shop/does-not-exist", "/blog/does-not-exist", "/academy/classes/does-not-exist"]) {
      test(`${path} is 404`, async ({ request }) => {
        const response = await request.get(path, { headers, maxRedirects: 0 });
        expect(response.status()).toBe(404);
      });
    }

    for (const path of ["/shop/fruits", "/shop/fruits/bananas"]) {
      test(`${path} is 200`, async ({ request }) => {
        const response = await request.get(path, { headers, maxRedirects: 0 });
        expect(response.status()).toBe(200);
      });
    }
  });
}
