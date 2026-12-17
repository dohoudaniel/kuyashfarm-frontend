import { expect, test, type Page } from "@playwright/test";

import { STAGING_API_URL, STAGING_URL } from "../../playwright.staging.config";
import { hydrated } from "../hydrated";

/**
 * The staging smoke test (launch checklist F, "End-to-end test passes on
 * staging"). Run with `npm run test:e2e:staging`; see
 * `playwright.staging.config.ts`.
 *
 * It checks what only a deployment can get wrong: the build pointed at the
 * right API, CORS and the refresh cookie between the two real domains, the
 * site hidden from search engines, and a card checkout reaching Paystack in
 * test mode. Completing the payment on Paystack's page, and the order turning
 * paid when the webhook lands, stays a step done by hand
 * (`product-docs/06_STAGING_RUNBOOK.md` §9): Paystack's hosted page is not
 * ours to script.
 */

const EMAIL = process.env.STAGING_CUSTOMER_EMAIL;
const PASSWORD = process.env.STAGING_CUSTOMER_PASSWORD;
const API_ORIGIN = new URL(STAGING_API_URL).origin;

/** Let each page finish its session refresh before leaving it (OI-4). */
async function visit(page: Page, path: string) {
  await page.goto(path, { waitUntil: "networkidle" });
}

async function signIn(page: Page) {
  await visit(page, "/login");
  const form = page.locator("form:visible").filter({ has: page.locator("#password") });
  await (await hydrated(form.locator("#email"))).fill(EMAIL!);
  await form.locator("#password").fill(PASSWORD!);
  await form.getByRole("button", { name: /sign in/i }).click();
  // A customer lands on their Home in the customer area after signing in
  // (CUSTOMER_HOME, owner, 16 December 2026); it was the shop's home page.
  await expect(page).toHaveURL(/\/account$/, { timeout: 30_000 });
}

function signedIn(page: Page) {
  return expect(page.getByRole("navigation").first().getByRole("link", { name: "Sign In" })).toHaveCount(0);
}

async function addFirstVegetable(page: Page) {
  await visit(page, "/shop/vegetables");
  const add = page.getByRole("button", { name: /^Add .+ to cart$/ });
  await (await hydrated(add.first())).click();
  await expect(page.getByRole("button", { name: /^Cart, [1-9]/ })).toBeVisible();
}

test.describe("the deployment", () => {
  test("the API is up and answers the site's origin", async ({ request }) => {
    const health = await request.get(`${STAGING_API_URL}/health/`);
    expect(health.status()).toBe(200);

    // The browser's preflight for a guest basket call. Without the two
    // custom headers allowed, no guest can add to a basket, and nothing
    // reaches any server log.
    const preflight = await request.fetch(`${STAGING_API_URL}/cart/`, {
      method: "OPTIONS",
      headers: {
        Origin: STAGING_URL,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type,x-cart-session,idempotency-key",
      },
    });
    const allowed = preflight.headers();
    expect(allowed["access-control-allow-origin"]).toBe(STAGING_URL);
    expect(allowed["access-control-allow-credentials"]).toBe("true");
    expect(allowed["access-control-allow-headers"]).toMatch(/x-cart-session/i);
    expect(allowed["access-control-allow-headers"]).toMatch(/idempotency-key/i);
  });

  test("the site was built for this API", async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (m) => {
      if (/Content Security Policy|CSP/i.test(m.text())) problems.push(m.text());
    });
    page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));

    const response = await page.goto("/", { waitUntil: "networkidle" });
    const csp = response?.headers()["content-security-policy"] ?? "";

    // A build without API_URL names localhost here.
    expect(csp).toContain(`connect-src 'self' ${API_ORIGIN}`);
    expect(problems).toEqual([]);
  });

  test("search engines are kept out", async ({ page, request }) => {
    const response = await page.goto("/");
    expect(response?.headers()["x-robots-tag"]).toContain("noindex");

    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toMatch(/Disallow: \/\s*$/m);
    expect(robots).not.toMatch(/Sitemap:/i);
  });
});

test.describe("a customer", () => {
  test("a guest basket survives signing in, and the session survives a reload and a second tab", async ({
    page,
    context,
  }) => {
    test.skip(!EMAIL || !PASSWORD, "set STAGING_CUSTOMER_EMAIL and STAGING_CUSTOMER_PASSWORD (a verified customer)");

    await addFirstVegetable(page);
    await signIn(page);
    await expect(page.getByRole("button", { name: /^Cart, [1-9]/ })).toBeVisible();

    // The refresh cookie, between the two real domains: SameSite=Lax holds
    // only because both are on kuyashfarm.com.
    await page.reload({ waitUntil: "networkidle" });
    await signedIn(page);

    const second = await context.newPage();
    await visit(second, "/shop/fruits");
    await signedIn(second);
  });

  test("a card checkout reaches Paystack", async ({ page }) => {
    test.skip(!EMAIL || !PASSWORD, "set STAGING_CUSTOMER_EMAIL and STAGING_CUSTOMER_PASSWORD (a verified customer)");

    await signIn(page);
    await addFirstVegetable(page);

    await visit(page, "/checkout");
    await expect(page.getByRole("heading", { name: "Order summary" })).toBeVisible();
    await page.getByLabel("Recipient name *").fill("Staging Smoke");
    await page.getByLabel("Street address *").fill("4 Karu Road");
    await page.getByLabel("City *").fill("Karu");
    await page.getByLabel("State *").selectOption("Nasarawa");
    await page.getByLabel("Phone *").fill("08031234567");
    await page.getByLabel(/I accept the/).check();

    await page.getByRole("button").filter({ hasText: "Card or transfer" }).click();
    const pay = page.getByRole("button", { name: "Pay with Paystack" });
    await expect(pay).toBeEnabled();
    await pay.click();

    // The API started a payment and sent the customer to Paystack. That the
    // key is a test key is the runbook's job (§4, §6): the settings accept a
    // live key under production settings, and nothing public says which it is.
    await page.waitForURL(/checkout\.paystack\.com/, { timeout: 30_000 });
  });
});
