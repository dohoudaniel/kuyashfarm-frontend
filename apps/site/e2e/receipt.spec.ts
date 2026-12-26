import { expect, test, type Locator } from "@playwright/test";

import { placeOrder, signedInCustomer } from "./customer";

/**
 * The receipt on a screen (found by eye, 26 December 2026): "Back to the
 * order" and "Print or save as PDF" were half under the site's header, and on
 * a phone the unit price ran into the amount ("₦9,500.00₦9,500.00").
 */

const box = async (element: Locator) => (await element.boundingBox())!;

for (const width of [360, 1280]) {
  test.describe(`the receipt at ${width} px`, () => {
    test.use({ viewport: { width, height: 844 } });

    test("clears the header, and its figures stand apart", async ({ page, request }) => {
      await signedInCustomer(page, request, `receipt-${width}`);
      const order = await placeOrder(page);

      // The longest line a farm order is likely to hold.
      await page.route(`**/orders/${order}/`, async (route) => {
        const response = await route.fetch();
        const body = await response.json();
        Object.assign(body.data.items[0], { quantity: 120, unit_price: "250000.00", line_total: "30000000.00" });
        await route.fulfill({ response, json: body });
      });
      await page.goto(`/orders/${order}/receipt`);
      await expect(page.getByText("₦30,000,000.00")).toBeVisible();
      await expect.soft(page).toHaveTitle(`Receipt for ${order} | Kuyash Farms`);

      const header = await box(page.getByRole("navigation", { name: "Main" }));
      for (const control of [
        page.getByRole("link", { name: "Back to the order" }),
        page.getByRole("button", { name: "Print or save as PDF" }),
      ]) {
        expect.soft((await box(control)).y).toBeGreaterThanOrEqual(header.y + header.height);
      }

      // Every row: at least 8 px between one cell's words and the next, inside the page.
      const gaps = await page.locator("#receipt tr").evaluateAll((rows) =>
        rows.flatMap((row) => {
          const words = [...row.children]
            .map((cell) => {
              const range = document.createRange();
              range.selectNodeContents(cell);
              return range.getBoundingClientRect();
            })
            .filter((rect) => rect.width > 0);
          return words.slice(1).map((rect, i) => Math.round(rect.left - words[i]!.right));
        }),
      );
      expect.soft(Math.min(...gaps), `gaps: ${gaps.join(", ")}`).toBeGreaterThanOrEqual(8);
      const receipt = page.locator("#receipt");
      expect.soft(await receipt.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
      await expect(receipt).toContainText("₦250,000.00");
    });
  });
}

test("a short receipt prints on one sheet", async ({ page, request, browserName }) => {
  test.skip(browserName !== "chromium", "Only Chromium can print to a PDF here.");
  await signedInCustomer(page, request, "receipt-print");
  const order = await placeOrder(page);
  await page.goto(`/orders/${order}/receipt`);
  await expect(page.getByRole("button", { name: "Print or save as PDF" })).toBeVisible();

  // The site's footer was hidden but kept its space: a second, blank sheet.
  const pdf = (await page.pdf({ format: "A4" })).toString("latin1");
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
});
