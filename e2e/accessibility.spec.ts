import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { hydrated } from "./hydrated";
import { verifyByEmail } from "./verify-email";

/**
 * WCAG 2.2 AA, checked by axe on real pages (Phase 4 task 6).
 *
 * The checkout path first — the pages a customer must get through to buy —
 * then every other public page. A serious or critical violation fails the
 * run. Automated checks find perhaps a third of real problems (they cannot
 * judge whether alt text is meaningful or whether focus order makes sense),
 * so this is a floor, not a certificate.
 *
 * The first run found the same few failures on almost every page: faint white
 * text on the dark sections, light grey text on white, two colour tokens just
 * under 4.5:1, and the chat button named "Open chat" over the words "Chat with
 * us".
 */

const API = process.env.E2E_API_URL ?? "http://127.0.0.1:8000/api/v1";
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

// The service pages are long and animated; axe on one takes seconds alone and
// far longer on a loaded runner.
test.describe.configure({ timeout: 90_000 });

async function audit(page: Page, label: string) {
  // Let entrance animations finish: axe measures the colours on screen, and
  // text mid-fade reads as low contrast.
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1200);
  // A fixed wait was enough in Chromium, not in WebKit, which started some
  // entrance fades later; wait for every finite animation to end as well.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((a) => a.playState !== "running" || a.effect?.getComputedTiming().iterations === Infinity),
  );
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  const blocking = results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({
      rule: v.id,
      help: v.help,
      nodes: v.nodes.slice(0, 5).map((n) => `${n.target.join(" ")} — ${n.failureSummary?.split("\n")[1]?.trim() ?? ""}`),
    }));
  expect(blocking, `${label}: ${JSON.stringify(blocking, null, 2)}`).toEqual([]);
}

async function first<T>(path: string, pick: (data: unknown) => T | undefined): Promise<T | undefined> {
  const response = await fetch(`${API}${path}`);
  if (!response.ok) return undefined;
  const body = (await response.json()) as { data: unknown };
  return pick(body.data);
}

const PASSWORD = "AnExampleP4ssword!";

/** A fresh, verified customer, signed in through the form (as signed-in.spec does). */
async function signedInCustomer(page: Page, request: APIRequestContext, label: string) {
  const email = `e2e-axe-${label}-${Date.now()}@example.com`;
  const response = await request.post(`${API}/auth/register/`, {
    data: { email, password: PASSWORD, password_confirm: PASSWORD, full_name: "Chidi Nwosu", accept_terms: true },
  });
  expect(response.status()).toBe(202);
  await verifyByEmail(request, email);

  await page.goto("/login");
  const form = page.locator("form:visible").filter({ has: page.locator("#password") });
  await (await hydrated(form.locator("#email"))).fill(email);
  await form.locator("#password").fill(PASSWORD);
  await form.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/$|\/categories/, { timeout: 20_000 });
}

// Both ends of the range the design system is checked at (Phase 7, DS-4): a
// phone and a wide desktop. Desktop Chrome's own viewport is 1280 wide.
const WIDTHS = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
];

for (const viewport of WIDTHS) {
  test.describe(`at ${viewport.width} px`, () => {
    test.use({ viewport });

    test.describe("accessibility: the checkout path", () => {
      for (const path of ["/", "/categories", "/shop/vegetables", "/login", "/register", "/forgot-password", "/orders"]) {
        test(`${path} has no serious or critical violations`, async ({ page }) => {
          await page.goto(path);
          await audit(page, path);
        });
      }

      test("a product page has none", async ({ page }) => {
        const product = await first("/products/?page_size=1", (d) => (d as { results: { slug: string; category_slug: string }[] }).results[0]);
        test.skip(!product, "no products seeded");
        await page.goto(`/shop/${product!.category_slug}/${product!.slug}`);
        await audit(page, "product page");
      });

      test("the cart drawer and the checkout form have none", async ({ page }) => {
        await page.goto("/shop/vegetables");
        await page.getByRole("button", { name: "Add", exact: true }).first().click();
        const cart = page.getByRole("button", { name: /^Cart, [1-9]/ });
        await expect(cart).toBeVisible();

        await cart.click();
        await audit(page, "cart drawer");

        await page.goto("/checkout");
        await expect(page.getByRole("heading", { name: "Order summary" })).toBeVisible();
        await audit(page, "checkout");
      });

      // Home and navigation (Phase 7 step 3): the open menus and a 404.
      test("the open menu and a 404 have none", async ({ page }) => {
        await page.goto("/");
        if (viewport.width < 1024) {
          const toggle = page.getByRole("button", { name: "Menu" });
          await (await hydrated(toggle)).click();
          await expect(toggle).toHaveAttribute("aria-expanded", "true");
          await audit(page, "phone menu, open");
        } else {
          const menu = page.getByRole("button", { name: "What we grow" });
          await (await hydrated(menu)).click();
          await expect(menu).toHaveAttribute("aria-expanded", "true");
          await audit(page, "desktop menu, open");
        }

        await page.goto("/this-page-does-not-exist");
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await audit(page, "404");
      });

      // The account pages of the shop redesign (Phase 7 step 2), signed in,
      // with one order placed so the history and the order page have content.
      test("order history, an order, the account and saved items have none, signed in", async ({ page, request }) => {
        test.setTimeout(180_000);
        await signedInCustomer(page, request, String(viewport.width));

        await page.goto("/shop/vegetables");
        await page.getByRole("button", { name: "Add", exact: true }).first().click();
        await expect(page.getByRole("button", { name: /^Cart, [1-9]/ })).toBeVisible();

        await page.goto("/checkout");
        await page.getByLabel("Recipient name *").fill("Chidi Nwosu");
        await page.getByLabel("Street address *").fill("22 Awolowo Road");
        await page.getByLabel("City *").fill("Lagos");
        await page.getByLabel("State *").selectOption("Lagos");
        await page.getByLabel("Phone *").fill("08039876543");
        await page.getByRole("button").filter({ hasText: "Cash on delivery" }).click();
        await page.getByLabel(/I accept the/).check();
        const placeOrder = page.getByRole("button", { name: "Place order" });
        await expect(placeOrder).toBeEnabled({ timeout: 15_000 });
        await placeOrder.click();
        await page.waitForURL(/\/orders\/[^/]+/, { timeout: 25_000 });
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 15_000 });
        await audit(page, "order page");

        await page.goto("/orders");
        await expect(page.getByRole("tab", { name: "All" })).toBeVisible({ timeout: 15_000 });
        await audit(page, "order history");

        for (const path of ["/profile", "/saved"]) {
          await page.goto(path);
          await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 15_000 });
          await audit(page, `${path}, signed in`);
        }
      });
    });

    test.describe("accessibility: the rest of the site", () => {
      const PAGES = [
        "/about",
        "/contact",
        "/academy",
        "/academy/programs",
        "/blog",
        "/become-wholesaler",
        "/become-distributor",
        "/saved",
        "/privacy",
        "/terms",
        "/cookies",
        "/services/poultry",
        "/services/livestock",
        "/services/fish-farming",
        "/services/crop-vegetable-production",
        "/services/palm-oil-production",
        "/services/groundnut-oil-production",
        "/services/paper-crate-manufacturing",
        "/projects/water-factory",
        "/projects/palm-oil-refinery",
        "/projects/slaughter-house",
        "/projects/soap-tissue-factory",
      ];
      for (const path of PAGES) {
        test(`${path} has no serious or critical violations`, async ({ page }) => {
          await page.goto(path);
          await audit(page, path);
        });
      }

      test("a class page has none", async ({ page }) => {
        const slug = await first("/academy/classes/", (d) => (d as { slug: string }[])[0]?.slug);
        test.skip(!slug, "no classes seeded");
        await page.goto(`/academy/classes/${slug}`);
        await audit(page, "class page");
      });
    });
  });
}
