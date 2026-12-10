import { expect, test } from "@playwright/test";

/**
 * Every route from DESIGN (ejirocastro/kuyashfarm) exists here and renders.
 *
 * Phase 0's exit criterion, as a test: after merging DESIGN into this
 * repository, `/about`, `/contact`, `/projects/*` and `/services/*` must all
 * be real pages. Before the merge none of them existed, so every case here
 * failed against `main` at 9feac35.
 *
 * A heading is the cheapest proof the page rendered rather than an error
 * boundary or the 404 page, both of which also answer with a document.
 */

const DESIGN_ROUTES = [
  "/about",
  "/contact",
  "/projects/palm-oil-refinery",
  "/projects/slaughter-house",
  "/projects/soap-tissue-factory",
  "/projects/water-factory",
  "/services/crop-vegetable-production",
  "/services/fish-farming",
  "/services/groundnut-oil-production",
  "/services/livestock",
  "/services/palm-oil-production",
  "/services/paper-crate-manufacturing",
  "/services/poultry",
];

test.describe("DESIGN's routes", () => {
  for (const route of DESIGN_ROUTES) {
    test(`${route} renders`, async ({ page }) => {
      const response = await page.goto(route);
      expect(response?.status(), `${route} status`).toBe(200);
      await expect(page.getByRole("heading").first()).toBeVisible();
      await expect(page.getByText(/page not found|couldn.t find/i)).toHaveCount(0);
    });
  }

  test("the contact form cannot fake a sent message", async ({ page }) => {
    // DESIGN's form waited 1.5 s and said "sent" without sending anything.
    // Since Phase 3 (F2) it posts to the API. A message sent the instant the
    // page loads is refused by the server's minimum fill time, so the page
    // must show that refusal, not a success panel.
    await page.goto("/contact");
    await page.getByLabel(/full name/i).fill("Ada Obi");
    await page.getByLabel(/email address/i).fill("ada@example.com");
    await page.getByLabel(/subject/i).selectOption("Farm Visits");
    await page.getByLabel(/^message/i).fill("Can a school group visit in March?");
    await page.getByRole("button", { name: /send message/i }).click();

    // Filtered: Next's empty route announcer is also role="alert".
    await expect(page.getByRole("alert").filter({ hasText: /quick|reload/i })).toBeVisible();
    await expect(page.getByText(/message sent/i)).toHaveCount(0);
  });

  test("links DESIGN made to pages that do not exist land somewhere real", async ({ page }) => {
    await page.goto("/shop/all");
    await expect(page).toHaveURL(/\/categories$/);

    await page.goto("/services");
    await expect(page).toHaveURL(/\/#services$/);
  });
});
