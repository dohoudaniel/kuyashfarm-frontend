import { expect, test } from "@playwright/test";

import { hydrated } from "./hydrated";
import { verificationLink } from "./verify-email";

/**
 * After verifying an email, carry on where you were (spec 17, NV-1 to NV-6).
 *
 * A visitor on the distributor page creates an account. The emailed link
 * carries the page they came from, and once the link has signed them in,
 * "Continue" takes them back to the application form, signed in. Every step is
 * the page a customer sees; the link is the one in the email.
 */

const PASSWORD = "AnExampleP4ssword!";

test.describe.configure({ timeout: 120_000 });

test("create an account from the distributor page, verify, and continue to the form", async ({
  page,
}) => {
  const email = `verify-next-${Date.now()}-${test.info().project.name}@example.com`;

  await page.goto("/become-distributor");
  await (await hydrated(page.getByRole("link", { name: "Create an account" }))).click();
  await expect(page).toHaveURL(/\/register\?next=%2Fbecome-distributor$/);

  const form = page.locator("form:visible").filter({ has: page.locator("#confirmPassword") });
  await (await hydrated(form.getByLabel("Full name"))).fill("Ngozi Okafor");
  await form.getByLabel("Email address").fill(email);
  await form.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await form.getByLabel("Confirm password").fill(PASSWORD);
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: /create account/i }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible({ timeout: 15_000 });

  const link = await verificationLink(email);
  expect(link).toContain("&next=%2Fbecome-distributor");

  await page.goto(link);
  await expect(page.getByRole("heading", { name: "You're all set" })).toBeVisible({ timeout: 15_000 });
  // The page does not leave by itself.
  await expect(page).toHaveURL(/\/verify-email\?/);

  await (await hydrated(page.getByRole("link", { name: "Continue" }))).click();
  await expect(page).toHaveURL(/\/become-distributor$/);
  await expect(page.locator("#business_name")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("link", { name: "Sign in to apply" })).toHaveCount(0);
});
