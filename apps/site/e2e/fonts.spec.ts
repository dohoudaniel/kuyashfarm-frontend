import { expect, test } from "@playwright/test";

/**
 * A page with prices downloads the two fonts it is set in, and nothing more.
 * The naira sign used to bring an 83 KB file of its own (`tests/naira-font.test.ts`).
 */
test("a page of prices fetches two fonts, not a third for the naira sign", async ({ page }) => {
  const fonts: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "font") fonts.push(request.url());
  });
  await page.goto("/shop", { waitUntil: "load" });
  await expect(page.getByText(/₦/).first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);

  expect(new Set(fonts).size, fonts.join("\n")).toBeLessThanOrEqual(2);
  // And it is the theme's own naira sign that is showing, not a system one.
  expect(await page.evaluate(() => document.fonts.check('16px "Naira"', "₦"))).toBe(true);
});
