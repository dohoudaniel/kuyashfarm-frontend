import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { expect, test, type Page } from "@playwright/test";

import { hydrated } from "../hydrated";
import { verificationLink } from "../verify-email";
import { auditPassword, persona, signIn } from "./personas";
import { tokenLinks } from "./mail";

/**
 * Area D, academy and business (spec 25 §5; walked 11 December 2026).
 *
 * The distributor books the `seed_audit` open class and cancels it, so the
 * seat count is unchanged after a run. A new account is signed up for the
 * wholesale application, because an application cannot be withdrawn and
 * would block the next run's.
 *
 * Not here: a paid class (Paystack), a guest booking (a guest cannot cancel,
 * so every run would use up a seat).
 */

test.describe.configure({ mode: "serial" });

const stamp = Date.now();
const applicant = `audit-new-${stamp}-d@kuyashfarms.test`;
const applicantPassword = `Apply-Audit-${stamp % 10_000}!`;
const subscriber = `audit-news-${stamp}@kuyashfarms.test`;

const OPEN_CLASS = "/academy/classes/audit-open-class";

/** Fill and send the booking form on a class page. */
async function book(page: Page) {
  await page.goto(OPEN_CLASS);
  const name = await hydrated(page.getByLabel(/^full name/i));
  // Wait for the session: pressed before it is restored, the form checks the
  // fields as a guest's and asks for an email address.
  await expect(page.getByText(/leave blank to use/i)).toBeVisible();
  await name.fill("Dayo Distributor");
  await page.getByLabel(/^phone number/i).fill("08031112222");
  await page.getByRole("button", { name: /^confirm registration$/i }).click();
}

/** Cancel a booking from its own page. */
async function cancelBooking(page: Page, url: string) {
  await page.goto(url);
  await (await hydrated(page.getByRole("button", { name: /^cancel booking$/i }))).click();
  await page.getByRole("dialog").getByRole("button", { name: /^cancel booking$/i }).click();
  await expect(page.getByText("This booking was cancelled and the seat released.")).toBeVisible();
}

/** A new customer, signed up and verified (signed in afterwards). */
async function signUpVerified(page: Page, email: string, password: string) {
  await page.goto("/register");
  await (await hydrated(page.locator("#name"))).fill("Wunmi Wholesale");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.locator("#confirmPassword").fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: /create account/i }).click();
  await page.goto(await verificationLink(email));
  await expect(page.getByRole("heading", { name: /you're all set/i })).toBeVisible();
}

/** Send the wholesale application with only the required fields. */
async function applyForWholesale(page: Page, business: string) {
  await page.goto("/become-wholesaler");
  await (await hydrated(page.locator("#business_name"))).fill(business);
  await page.locator("#business_address").fill("3 Market Road, Lafia");
  await page.locator("#contact_phone").fill("08035556666");
  await page.getByRole("button", { name: /^submit application$/i }).click();
  await expect(page.getByRole("heading", { name: "Application received" })).toBeVisible();
}

/** Undo a booking an earlier, interrupted run left behind. */
async function clearOldBooking(page: Page) {
  await page.goto("/academy/dashboard");
  await expect(page.getByRole("heading", { name: /welcome back/i })).toBeVisible();
  const row = page.locator("li, article, div").filter({ hasText: "Layer management (audit)" }).filter({ hasText: "Confirmed" });
  const view = row.getByRole("link", { name: /^view$/i }).first();
  if (await view.isVisible()) await cancelBooking(page, (await view.getAttribute("href"))!);
}

test("programmes list with their level, length and price", async ({ page }) => {
  await page.goto("/academy/programs");
  await expect(page.getByRole("heading", { name: "Programmes", level: 1 })).toBeVisible();
  await expect(page.getByText(/^\d+ programmes$/)).toBeVisible();
  await expect(page.getByText("Poultry basics (audit)")).toBeVisible();
});

test("a full class says so and offers no form", async ({ page }) => {
  await page.goto("/academy/classes/audit-full-class");
  await expect(page.getByText("This class is full").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /confirm registration/i })).toHaveCount(0);
});

test("a free class is booked, shown on the dashboard, not offered twice, and cancelled", async ({ page }) => {
  await signIn(page, persona("distributor"), auditPassword(), "/academy/dashboard");
  await clearOldBooking(page);

  await book(page);
  await expect(page).toHaveURL(/\/academy\/registrations\/KFA-[\w-]+/, { timeout: 20_000 });
  const bookingUrl = new URL(page.url()).pathname;
  await expect(page.getByText("You're all set. We'll see you on the day.")).toBeVisible();

  await page.goto("/academy/dashboard");
  await expect(page.getByText("Layer management (audit)").first()).toBeVisible();

  // Booked, the class page points to the booking instead of the form (P8-D-1).
  await page.goto(OPEN_CLASS);
  await expect(page.getByText(/you have a seat on this class/i)).toBeVisible();
  await expect(page.getByRole("button", { name: /^confirm registration$/i })).toHaveCount(0);

  await cancelBooking(page, bookingUrl);
});

test("a new customer applies for wholesale and uploads a document; a fake PDF is refused", async ({ page }) => {
  await signUpVerified(page, applicant, applicantPassword);
  await applyForWholesale(page, "Wunmi Kitchens Ltd");
  await expect(page.getByRole("heading", { name: "Application received" })).toBeInViewport();

  const pdf = join(tmpdir(), `audit-cac-${stamp}.pdf`);
  writeFileSync(pdf, "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Count 0/Kids[]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");
  const fake = join(tmpdir(), `audit-fake-${stamp}.pdf`);
  writeFileSync(fake, "not a pdf");
  const inputs = page.locator('input[type="file"]');
  await inputs.nth(0).setInputFiles(pdf);
  await expect(page.getByText(`audit-cac-${stamp}.pdf`)).toBeVisible();
  await page.locator('input[type="file"]').last().setInputFiles(fake);
  await expect(page.getByText("Upload a PDF or an image (JPEG, PNG or WebP).")).toBeVisible();

  await page.goto("/profile");
  await page.getByRole("tab", { name: /applications/i }).click();
  await expect(page.getByText("Wunmi Kitchens Ltd")).toBeVisible();
  await expect(page.getByText("Pending", { exact: true })).toBeVisible();
});

test("newsletter: subscribe, confirm by email, unsubscribe by email", async ({ page }) => {
  await page.goto("/academy");
  const form = page.getByRole("region", { name: "Hear about new classes" });
  await (await hydrated(form.getByLabel("Email address"))).fill(subscriber);
  await form.getByRole("button", { name: /^subscribe$/i }).click();
  await expect(form.getByText("Check your email")).toBeVisible();

  await expect.poll(() => tokenLinks(subscriber, "/newsletter/confirm").length).toBeGreaterThan(0);
  await page.goto(tokenLinks(subscriber, "/newsletter/confirm").at(-1)!);
  await expect(page.getByRole("heading", { name: "You're subscribed" })).toBeVisible();

  await expect.poll(() => tokenLinks(subscriber, "/newsletter/unsubscribe").length).toBeGreaterThan(0);
  await page.goto(tokenLinks(subscriber, "/newsletter/unsubscribe").at(-1)!);
  await (await hydrated(page.getByRole("button", { name: /yes, unsubscribe me/i }))).click();
  await expect(page.getByRole("heading", { name: "You've been unsubscribed" })).toBeVisible();
});

test("academy and business pages fit a 375 px screen", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await signIn(page, persona("distributor"), auditPassword(), "/academy/dashboard");
  for (const path of ["/academy/programs", OPEN_CLASS, "/become-wholesaler", "/become-distributor"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

// ── Open findings (FINDINGS.md). Each fails until its fix lands. ─────────────

test.describe("open findings", () => {
  test("P8-D-1: a booked person is told so on the class page", async ({ page }) => {
    await signIn(page, persona("distributor"), auditPassword(), "/academy/dashboard");
    await clearOldBooking(page);
    await book(page);
    await expect(page).toHaveURL(/\/academy\/registrations\/KFA-[\w-]+/, { timeout: 20_000 });
    const bookingUrl = new URL(page.url()).pathname;
    try {
      await page.goto(OPEN_CLASS);
      await expect(page.getByRole("heading", { name: "Layer management (audit)", level: 1 })).toBeVisible();
      await expect(page.getByText(/you have a seat on this class/i)).toBeVisible();
      await expect(page.getByRole("link", { name: /see your booking/i })).toHaveAttribute("href", bookingUrl);
      await expect(page.getByRole("button", { name: /^confirm registration$/i })).toHaveCount(0);
    } finally {
      await cancelBooking(page, bookingUrl);
    }
  });

  test("P8-D-2: a verified distributor is not asked to apply again", async ({ page }) => {
    await signIn(page, persona("distributor"), auditPassword(), "/become-distributor");
    await expect(page.getByRole("heading", { name: "Become a distributor", level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expect(page.getByText(/already a verified distributor/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /^submit application$/i })).toHaveCount(0);
  });

  test("P8-D-3: supporting documents can be chosen from the keyboard", async ({ page }) => {
    // The document step appears once, after an application, so this needs an
    // account of its own.
    await signUpVerified(page, `audit-new-${stamp}-d3@kuyashfarms.test`, applicantPassword);
    await applyForWholesale(page, "Keyboard Foods Ltd");
    const tabbable = await page
      .locator('input[type="file"]')
      .first()
      .evaluate((input) => getComputedStyle(input).display !== "none" && input.tabIndex >= 0);
    expect(tabbable).toBe(true);
    await expect(page.getByLabel("Upload CAC certificate")).toBeAttached();
  });

  test("P8-D-5: the academy dashboard fits a 375 px screen", async ({ page }) => {
    test.fail(true, "P8-D-5: the registration history table widens the page by 73 px");
    await page.setViewportSize({ width: 375, height: 812 });
    await signIn(page, persona("distributor"), auditPassword(), "/academy/dashboard");
    await expect(page.getByRole("heading", { name: "Registration history" })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("P8-D-4: 'All levels' appears once in the programmes filter", async ({ page }) => {
    test.fail(true, "P8-D-4: the filter lists 'All levels' twice");
    await page.goto("/academy/programs");
    const level = page.getByRole("combobox").filter({ has: page.locator("option", { hasText: "Beginner" }) });
    await expect(level.locator("option", { hasText: /^All levels$/ })).toHaveCount(1);
  });
});
