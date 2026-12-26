import { expect, test } from "@playwright/test";

import { hydrated } from "./hydrated";

/**
 * A crop's season, cycle and yield stand in three narrow boxes on a phone.
 * "December" stuck out of maize's (found by eye, 26 December 2026): every
 * crop is opened at two phone widths and each fact must fit its box.
 */

for (const width of [360, 390]) {
  test.describe(`a crop's facts at ${width} px`, () => {
    test.use({ viewport: { width, height: 844 }, hasTouch: true });

    test("fit their boxes, for every crop", async ({ page }) => {
      await page.goto("/services/crop-vegetable-production");
      const crops = page.locator("button[aria-pressed]").filter({ has: page.locator("img") });
      await hydrated(crops.first());
      const total = await crops.count();
      expect(total).toBeGreaterThan(5);

      const sticksOut: string[] = [];
      for (let i = 0; i < total; i++) {
        const crop = crops.nth(i);
        const name = (await crop.locator("p").first().innerText()).trim();
        await crop.click();
        await expect(page.getByRole("heading", { name, exact: true, level: 3 })).toBeVisible();
        const facts = page.getByText("Season", { exact: true }).locator("xpath=../..").locator("p");
        expect(await facts.count(), `${name}: three facts, each with its label`).toBe(6);
        sticksOut.push(
          ...(await facts.evaluateAll((all) =>
            all.filter((p) => p.scrollWidth > p.clientWidth).map((p) => p.textContent ?? ""),
          )).map((text) => `${name}: ${text}`),
        );
      }
      expect(sticksOut, sticksOut.join("\n")).toEqual([]);
    });
  });
}
