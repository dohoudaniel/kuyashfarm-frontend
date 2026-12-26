import { expect, test, type Page } from "@playwright/test";

import { hydrated } from "../hydrated";
import { AUDIT_API_URL } from "./stack";

/**
 * Area A, the public site, as a guest (spec 25 §5; walked 11 December 2026).
 *
 * Uses the `seed_audit` data: the published service and project, the live and
 * the draft blog post, the open and the full class.
 *
 * Not here: P8-A-1 (a rate-limited server fetch rendered a published page as a
 * 404, fixed) happens inside the site's server, where a browser test cannot
 * reach; its tests are in `tests/render-not-404.test.ts`. The API-down
 * banner is server-rendered for the same reason; it was walked by stopping the
 * API and is covered by `tests/api-banner-layout.test.tsx`.
 */

const PAGES = [
  "/",
  "/about",
  "/academy",
  "/academy/programs",
  "/academy/classes/audit-open-class",
  "/academy/classes/audit-full-class",
  "/become-distributor",
  "/become-wholesaler",
  "/blog",
  "/blog/audit-published-post",
  "/shop/fruits",
  "/shop/fruits/bananas",
  "/shop",
  "/services/audit-service",
  "/projects",
  "/projects/audit-project",
  "/contact",
  "/cookies",
  "/privacy",
  "/terms",
  "/login",
  "/register",
  "/forgot-password",
];

const MISSING = ["/no-such-page", "/shop/nope", "/shop/fruits/nope", "/blog/audit-draft-post"];

/** Script errors on the page, and requests that failed outright. */
function watch(page: Page) {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(`script error: ${error.message}`));
  page.on("requestfailed", (request) => {
    // A navigation away cancels in-flight prefetches; that is not a fault.
    if (request.failure()?.errorText.includes("ERR_ABORTED")) return;
    problems.push(`request failed: ${request.url()}`);
  });
  return problems;
}

test.describe("every public page", () => {
  for (const path of PAGES) {
    test(`${path} answers 200 with one h1, no script errors, no sideways scroll`, async ({ page }) => {
      const problems = watch(page);
      const response = await page.goto(path, { waitUntil: "networkidle" });
      expect(response?.status()).toBe(200);
      await expect(page.locator("h1")).toHaveCount(1);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow).toBe(false);
      expect(problems).toEqual([]);
    });
  }

  for (const path of MISSING) {
    test(`${path} answers 404 with a way back`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(404);
      await expect(page.getByRole("link", { name: /home|shop/i }).first()).toBeVisible();
    });
  }
});

test("P8-A-4: blog cards show a date, not a raw timestamp", async ({ page }) => {
  await page.goto("/blog", { waitUntil: "networkidle" });
  await expect(page.getByText(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/)).toHaveCount(0);
});

test.describe("on a phone (375 px)", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  for (const path of ["/", "/shop/fruits", "/shop/fruits/bananas", "/blog", "/contact", "/register"]) {
    test(`${path} has no sideways scroll`, async ({ page }) => {
      await page.goto(path, { waitUntil: "networkidle" });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow).toBe(false);
    });
  }
});

test("P8-A-5: a post without a cover shows no broken image", async ({ page }) => {
  await page.goto("/blog", { waitUntil: "networkidle" });
  const broken = await page.locator("main img").evaluateAll((images) =>
    images.filter((image) => {
      const img = image as HTMLImageElement;
      return img.complete && img.naturalWidth === 0;
    }).length,
  );
  expect(broken).toBe(0);
});

test("a non-production build is not indexable", async ({ page, request }) => {
  const robots = await request.get("/robots.txt");
  expect(await robots.text()).toMatch(/Disallow: \/\s*$/m);
  const response = await page.goto("/");
  expect(response?.headers()["x-robots-tag"]).toContain("noindex");
  expect(response?.headers()["x-frame-options"]).toBe("DENY");
  expect(response?.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
});

test("P8-A-2: a guest's shop grid does not ask for saved items", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => {
    if (request.url().startsWith(`${AUDIT_API_URL}/wishlist/`)) asked.push(request.url());
  });
  await page.goto("/shop/fruits", { waitUntil: "networkidle" });
  expect(asked).toEqual([]);
});

test("the contact form refuses empty fields and sends a real message", async ({ page }) => {
  await page.goto("/contact");
  const name = await hydrated(page.getByLabel(/full name/i));
  const send = page.getByRole("button", { name: /send message/i });

  await send.click();
  expect(await name.evaluate((input: HTMLInputElement) => input.validity.valueMissing)).toBe(true);

  await name.fill("Audit Guest");
  await page.getByLabel(/email address/i).fill("audit-contact@kuyashfarms.test");
  await page.getByLabel(/subject/i).selectOption("General Enquiry");
  await page.getByLabel(/message/i).fill("Audit journey: do you deliver to Abuja on weekends?");
  // The API refuses a message sent under three seconds after the form loaded
  // (`core/contact.py`, MIN_SECONDS): a person takes longer than that.
  await page.waitForTimeout(3_500);

  const posted = page.waitForResponse((response) => response.url() === `${AUDIT_API_URL}/contact/`);
  await send.click();
  expect((await posted).status()).toBe(202);
  await expect(page.getByRole("heading", { name: /message sent/i })).toBeVisible();
});

test("P8-A-3: every product card keeps its price beside the Add button", async ({ page }) => {
  // Seen at 1440 px, four cards to a row: "₦4,000.00 per bunch" was too
  // wide, so Bananas put its price above the button while "per kg" cards
  // kept it beside. The row no longer wraps; a long unit wraps inside the
  // price (packages/ui/ProductCard.tsx). The home page has the four in a row;
  // the shop stacks its narrower cards on purpose.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });
  const stacked = await page
    .getByRole("button", { name: /^add .* to cart$/i })
    .evaluateAll((buttons) =>
      buttons.slice(0, 8).filter((button) => {
        // The action's wrapper follows the price in the row; its first
        // child is the amount.
        const price = button.parentElement?.previousElementSibling?.firstElementChild?.getBoundingClientRect();
        return price !== undefined && price.bottom <= button.getBoundingClientRect().top;
      }).length,
    );
  expect(stacked).toBe(0);
});

test.describe("open findings", () => {
  test.fail();




});
