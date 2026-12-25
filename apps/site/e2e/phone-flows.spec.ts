import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { devices, expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { signedInCustomer } from "./customer";
import { hydrated } from "./hydrated";
import { verificationLink } from "./verify-email";

/**
 * The four flows on an emulated mid-range Android (Phase 7 step 7, VR-4;
 * `product-docs/15_VERIFY_SPEC.md`).
 *
 * A Pixel 7 (412 × 915 screen, touch), the CPU slowed 4× and Lighthouse's
 * "slow 4G" (150 ms round trip, 1.6 Mbps down, 750 kbps up), against the
 * production build the suite serves. Each step is timed and photographed.
 *
 * The exit is that every flow completes. There are no timing budgets yet
 * (`04_LAUNCH_CHECKLIST.md` sets none), so the times are a baseline for the
 * report; a step over 5 seconds is a finding there, not a failure here.
 *
 * Chromium only: the slowdown uses the DevTools protocol.
 */

const API = process.env.E2E_API_URL ?? "http://127.0.0.1:8000/api/v1";
const PASSWORD = "AnExampleP4ssword!";
const OUT = join("test-results", "phone-flows");
const SLOW_STEP_MS = 5_000;
const WAIT = { timeout: 60_000 };

// The page area of a 412 × 915 screen once the browser bar is drawn: 412 × 839.
const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices["Pixel 7"];
test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });
test.describe.configure({ timeout: 600_000 });
test.skip(({ browserName }) => browserName !== "chromium", "the slowdown needs the DevTools protocol");

interface Step {
  flow: string;
  step: string;
  ms: number;
}

/** Slows this page to the profile, and returns a timer that photographs each step. */
async function onThePhone(page: Page, flow: string) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });

  const steps: Step[] = [];
  mkdirSync(OUT, { recursive: true });
  const slug = flow.replace(/\W+/g, "-").toLowerCase();

  async function step(name: string, run: () => Promise<void>) {
    const start = Date.now();
    await run();
    const ms = Date.now() - start;
    steps.push({ flow, step: name, ms });
    console.log(`${flow} | ${name} | ${(ms / 1000).toFixed(1)} s${ms > SLOW_STEP_MS ? " | SLOW" : ""}`);
    // After the clock stops: the photograph is not part of the step.
    await page.screenshot({ path: join(OUT, `${slug}-${steps.length}.png`) });
  }

  function save() {
    writeFileSync(join(OUT, `${slug}.json`), JSON.stringify(steps, null, 2));
  }

  return { step, save };
}

/** The first screen is usable once its heading is on screen and React has taken it over. */
async function usable(page: Page) {
  await hydrated(page.getByRole("heading", { level: 1 }));
}

async function firstOpenClass(request: APIRequestContext): Promise<string> {
  const classes = (await (await request.get(`${API}/academy/classes/`)).json()).data as Array<{
    slug: string;
    is_open_for_registration: boolean;
  }>;
  const open = classes.find((c) => c.is_open_for_registration);
  expect(open, "the seed should provide at least one bookable class").toBeTruthy();
  return open!.slug;
}

test("shop: home to an order page", async ({ page }) => {
  const { step, save } = await onThePhone(page, "Shop to order");

  await step("first screen: home", async () => {
    await page.goto("/", { waitUntil: "commit" });
    await usable(page);
  });
  // The home page tells the farm's story (spec 22); its shop button leads to
  // the market, and the market to the whole shop.
  await step("tap Explore products: the market", async () => {
    await page.getByRole("link", { name: "Explore products" }).click();
    await page.waitForURL(/\/market$/, WAIT);
    await usable(page);
  });
  await step("tap See the whole shop: categories", async () => {
    await page.getByRole("link", { name: "See the whole shop" }).click();
    await page.waitForURL(/\/categories$/, WAIT);
    await usable(page);
  });
  await step("tap a category: the vegetables shelf", async () => {
    await page.locator('a[href="/shop/vegetables"]').first().click();
    await page.waitForURL(/\/shop\/vegetables$/, WAIT);
    await expect(page.getByRole("button", { name: /^Add .+ to cart$/ }).first()).toBeVisible(WAIT);
  });
  let product = "";
  await step("tap a product: its page", async () => {
    const card = page.locator("article").filter({ has: page.getByRole("button", { name: /^Add .+ to cart$/ }) }).first();
    product = (await card.getByRole("heading").first().innerText()).trim();
    await card.getByRole("link", { name: product }).click();
    await expect(page.getByRole("heading", { name: product, level: 1 })).toBeVisible(WAIT);
    await hydrated(page.getByRole("button", { name: "Add to cart" }));
  });
  await step("add to cart", async () => {
    await page.getByRole("button", { name: "Add to cart" }).click();
    await expect(page.getByRole("button", { name: /^Cart, [1-9]/ })).toBeVisible(WAIT);
  });
  await step("open checkout", async () => {
    await page.goto("/checkout", { waitUntil: "commit" });
    await expect(page.getByRole("heading", { name: "Your order" })).toBeVisible(WAIT);
    await hydrated(page.getByLabel("Recipient name *"));
  });
  await step("fill the address and choose cash on delivery", async () => {
    await page.getByLabel("Email *").fill(`e2e-phone-${Date.now()}@example.com`);
    await page.getByLabel("Recipient name *").fill("Amaka Eze");
    await page.getByLabel("Street address *").fill("4 Karu Road");
    await page.getByLabel("City *").fill("Karu");
    await page.getByLabel("State *").selectOption("Nasarawa");
    await page.getByLabel("Phone *").fill("08031234567");
    await page.locator("label").filter({ hasText: "Cash on delivery" }).click();
    await page.getByLabel(/I accept the/).check();
    await expect(page.getByRole("button", { name: "Place order" })).toBeEnabled(WAIT);
  });
  await step("place the order: its page", async () => {
    await page.getByRole("button", { name: "Place order" }).click();
    await page.waitForURL(/\/orders\/[^/]+/, WAIT);
    await expect(page.getByRole("heading", { name: "What is in it" })).toBeVisible(WAIT);
    await expect(page.getByText(product).first()).toBeVisible(WAIT);
  });
  save();
});

test("account: sign up, verify, sign in", async ({ page }) => {
  const { step, save } = await onThePhone(page, "Sign up and sign in");
  const email = `e2e-phone-${Date.now()}@example.com`;
  const form = page.locator("form:visible").filter({ has: page.locator("#confirmPassword") });

  await step("first screen: register", async () => {
    await page.goto("/register", { waitUntil: "commit" });
    await hydrated(form.getByLabel("Full name"));
  });
  await step("fill and submit the form", async () => {
    await form.getByLabel("Full name").fill("Amaka Eze");
    await form.getByLabel("Email address").fill(email);
    await form.getByLabel("Phone number").fill("08031234567");
    await form.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await form.getByLabel("Confirm password").fill(PASSWORD);
    await form.getByRole("checkbox").check();
    await form.getByRole("button", { name: /create account/i }).click();
    await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible(WAIT);
  });
  await step("open the link in the email", async () => {
    await page.goto(await verificationLink(email), { waitUntil: "commit" });
    await expect(page.getByRole("heading", { name: /email verified|you're all set/i })).toBeVisible(WAIT);
  });
  // A fresh link signs the customer in on its own. Sign-in is timed anyway,
  // from a phone with no session, as on their next visit.
  await page.context().clearCookies();
  const login = page.locator("form:visible").filter({ has: page.locator("#password") });
  await step("first screen: sign in", async () => {
    await page.goto("/login", { waitUntil: "commit" });
    await hydrated(login.locator("#email"));
  });
  await step("sign in", async () => {
    await login.locator("#email").fill(email);
    await login.locator("#password").fill(PASSWORD);
    await login.getByRole("button", { name: /sign in/i }).click();
    // A customer lands on their Home in the customer area after signing in
    // (CUSTOMER_HOME, owner, 16 December 2026); it was the shop's home page.
    await expect(page).toHaveURL(/\/account$/, WAIT);
    await usable(page);
  });
  save();
});

test("business: a distributor application", async ({ page, request }) => {
  // The account is made through the API: signing up is the flow above.
  await signedInCustomer(page, request, "phone");
  const { step, save } = await onThePhone(page, "Distributor application");

  await step("first screen: become a distributor", async () => {
    await page.goto("/become-distributor", { waitUntil: "commit" });
    await usable(page);
    await hydrated(page.locator("#business_name"));
  });
  await step("fill the application", async () => {
    await page.locator("#business_name").fill("Karu Fresh Foods");
    await page.locator("#business_address").fill("12 Keffi Road, Karu");
    await page.locator("#monthly_volume_capacity").selectOption({ index: 1 });
    await page.getByRole("button", { name: "Poultry" }).click();
    const coverage = page.getByRole("group", { name: /coverage area/i });
    await coverage.getByRole("button", { name: "Nasarawa" }).click();
    await page.locator("#contact_phone").fill("08031234567");
  });
  await step("submit: application received", async () => {
    await page.getByRole("button", { name: "Submit application" }).click();
    // On screen, not just on the page: the long form it replaces had left a
    // phone scrolled to the footer.
    await expect(page.getByRole("heading", { name: "Application received" })).toBeInViewport(WAIT);
  });
  save();
});

test("academy: book a seat on a class", async ({ page, request }) => {
  const slug = await firstOpenClass(request);
  const { step, save } = await onThePhone(page, "Academy booking");

  await step("first screen: academy", async () => {
    await page.goto("/academy", { waitUntil: "commit" });
    await usable(page);
  });
  await step("open a class", async () => {
    await page.goto(`/academy/classes/${slug}`, { waitUntil: "commit" });
    await expect(page.getByRole("heading", { name: /Register for this class/ })).toBeVisible(WAIT);
    await hydrated(page.getByLabel(/full name/i));
  });
  await step("fill and confirm: the booking page", async () => {
    const email = `e2e-phone-academy-${Date.now()}@example.com`;
    await page.getByLabel(/full name/i).fill("Adaeze Okonkwo");
    await page.getByLabel(/email address/i).fill(email);
    await page.getByLabel(/phone number/i).fill("08031234567");
    await page.getByRole("button", { name: /confirm registration/i }).click();
    await page.waitForURL(/\/academy\/registrations\/[^/]+/, WAIT);
    await expect(page.getByText(email)).toBeVisible(WAIT);
  });
  save();
});
