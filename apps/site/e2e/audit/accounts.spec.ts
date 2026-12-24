import { readdirSync, readFileSync, statSync } from "node:fs";

import { expect, test, type Page } from "@playwright/test";

import { hydrated } from "../hydrated";
import { emailedSubjects, verificationLink } from "../verify-email";
import {
  auditPassword,
  auditRecoveryCode,
  auditTotpSecret,
  freshTotp,
  persona,
  signIn,
  submitPassword,
  totp,
} from "./personas";
import { AUDIT_MAIL_DIR, AUDIT_SITE_URL } from "./stack";

/**
 * Area B, accounts (spec 25 §5; walked 11 December 2026).
 *
 * Each run signs up its own customer and deletes it at the end, so the only
 * shared persona it changes is `two-factor` (a recovery code used, the
 * authenticator replaced). Run `seed_audit` before the next run.
 *
 * Not here: Google sign-in (Google's page), real email delivery.
 */

test.describe.configure({ mode: "serial" });

const stamp = Date.now();
const newcomer = `audit-new-${stamp}@kuyashfarms.test`;
const firstPassword = `Fresh-Signup-${stamp % 10_000}!`;
const resetPassword = `Reset-Audit-${stamp % 10_000}!`;
const changedPassword = `Changed-Audit-${stamp % 10_000}!`;

/** Every reset link sent to `email`, newest last, read from the mail folder. */
function resetLinks(email: string): string[] {
  const files = readdirSync(AUDIT_MAIL_DIR)
    .map((name) => `${AUDIT_MAIL_DIR}/${name}`)
    .sort((a, b) => statSync(a).mtimeMs - statSync(b).mtimeMs);
  const links: string[] = [];
  for (const file of files) {
    const text = readFileSync(file, "utf8").replace(/=\r?\n/g, "").replace(/=3D/g, "=");
    for (const message of text.split(/^-{70,}$/m)) {
      if (!message.includes(`To: ${email}`)) continue;
      const match = message.match(/\/reset-password\?uid=([\w-]+)&(?:amp;)?token=([\w-]+)/);
      if (match) links.push(`/reset-password?uid=${match[1]}&token=${match[2]}`);
    }
  }
  return links;
}

async function signUp(page: Page, email: string, password: string) {
  await page.goto("/register");
  await (await hydrated(page.locator("#name"))).fill("Nkechi Newcomer");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.locator("#confirmPassword").fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: /create account/i }).click();
}

/** The customer area puts every setting on one page (FE #127). */
async function openSecurity(page: Page) {
  await page.goto("/profile#security");
  await expect(page.getByRole("heading", { name: /sign-in and security/i })).toBeVisible();
}

async function openPasswordForm(page: Page) {
  await openSecurity(page);
  await page.getByRole("button", { name: /^change password$/i }).click();
  await expect(page.locator("#current")).toBeVisible();
}

/** The person's name: a button on public pages, plain text in the customer area. */
function nameShown(page: Page, name: RegExp) {
  return page
    .getByRole("button", { name })
    .or(page.getByRole("navigation", { name: "Your account" }).getByText(name))
    .first();
}

test("sign-up needs the terms, then asks the person to check their email", async ({ page }) => {
  await page.goto("/register");
  await (await hydrated(page.locator("#name"))).fill("Nkechi Newcomer");
  await page.locator("#email").fill(newcomer);
  await page.locator("#password").fill(firstPassword);
  await page.locator("#confirmPassword").fill(firstPassword);
  await page.getByRole("button", { name: /create account/i }).click();
  expect(await page.getByRole("checkbox").evaluate((box: HTMLInputElement) => box.validity.valueMissing)).toBe(true);

  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: /create account/i }).click();
  await expect(page.getByRole("heading", { name: /check your email/i })).toBeAttached();
});

// Fixed: the heading takes focus, which brings it into view.
test("P8-B-1: after sign-up, 'Check your email' is in view", async ({ page }) => {
  await signUp(page, `audit-new-${stamp}-b1@kuyashfarms.test`, firstPassword);
  await expect(page.getByRole("heading", { name: /check your email/i })).toBeInViewport({ timeout: 5_000 });
});

test("an unverified account cannot sign in, and can ask for the link again", async ({ page }) => {
  const before = emailedSubjects(newcomer).length;
  await submitPassword(page, newcomer, firstPassword);
  await expect(page.getByText(/verify your email address before signing in/i)).toBeVisible();

  await page.getByRole("button", { name: /send the link again/i }).click();
  await expect(page.getByText(/an email is on its way/i)).toBeVisible();
  await expect.poll(() => emailedSubjects(newcomer).length).toBe(before + 1);
});

test("the newest link verifies and signs in", async ({ page }) => {
  await page.goto(await verificationLink(newcomer));
  // Each test is a new browser, and this one did not sign up (A4 AUTH-1).
  await page.getByLabel("Password", { exact: true }).fill(firstPassword);
  await page.getByRole("button", { name: /save and sign in/i }).click();
  await expect(page.getByRole("heading", { name: /you're all set/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /nkechi/i })).toBeVisible();
});

// Fixed: a failed link for a confirmed, signed-in person says so.
test("P8-B-2: an old link tells a verified, signed-in person they are confirmed", async ({ page }) => {
  const email = `audit-new-${stamp}-b2@kuyashfarms.test`;
  await signUp(page, email, firstPassword);
  const first = await verificationLink(email);
  await submitPassword(page, email, firstPassword);
  await page.getByRole("button", { name: /send the link again/i }).click();
  await expect.poll(() => emailedSubjects(email).length).toBe(2);
  await page.goto(await verificationLink(email));
  await expect(page.getByRole("heading", { name: /you're all set/i })).toBeVisible();

  await page.goto(first);
  await expect(page.getByText(/already confirmed/i)).toBeVisible({ timeout: 5_000 });
});

test("a closed account is told so after the right password; a wrong one learns nothing", async ({ page }) => {
  // Owner decision, 15 December 2026: it used to get "Invalid email or password." too.
  await submitPassword(page, persona("customer"), "not-the-password-1");
  await expect(page.getByText("Invalid email or password.")).toBeVisible();

  await submitPassword(page, persona("deactivated"), "not-the-password-1");
  await expect(page.getByText("Invalid email or password.")).toBeVisible();

  await submitPassword(page, persona("deactivated"), auditPassword());
  await expect(page.getByText(/^This account is closed\. Contact us at .+ if you think this is a mistake\.$/)).toBeVisible();
});

test("forgot password does not say whether the account exists; the link resets it", async ({ page }) => {
  await page.goto("/forgot-password");
  await (await hydrated(page.locator("#email"))).fill(newcomer);
  await page.getByRole("button", { name: /send reset link/i }).click();
  await expect(page.getByText(/if .* has an account with us/i)).toBeVisible();

  await expect.poll(() => resetLinks(newcomer).length).toBeGreaterThan(0);
  await page.goto(resetLinks(newcomer).at(-1)!);
  await (await hydrated(page.getByLabel(/^new password/i))).fill(resetPassword);
  await page.getByLabel(/confirm new password/i).fill(resetPassword);
  await page.getByRole("button", { name: /change password/i }).click();
  await expect(page.getByText(/signed out every other device/i)).toBeVisible();

  await signIn(page, newcomer, resetPassword);
});

test("two-factor: a wrong code is refused, the app's code signs in", async ({ page }) => {
  await submitPassword(page, persona("two-factor"), auditPassword());
  const code = await hydrated(page.locator("#code"));
  await code.fill("000000");
  await code.press("Enter");
  await expect(page.getByText("That code is not right.")).toBeVisible();

  await code.fill(await freshTotp(page, auditTotpSecret()));
  await code.press("Enter");
  await expect(page).not.toHaveURL(/\/login/);
  await expect(nameShown(page, /tunde/i)).toBeVisible();
});

// Fixed: a wrong code is cleared and the box focused.
test("P8-B-4: after a wrong two-factor code, the next code can be typed", async ({ page }) => {
  await submitPassword(page, persona("two-factor"), auditPassword());
  const code = await hydrated(page.locator("#code"));
  await code.fill("000000");
  await code.press("Enter");
  await expect(page.getByText("That code is not right.")).toBeVisible();
  await code.pressSequentially("123456");
  await expect(code).toHaveValue("123456", { timeout: 2_000 });
});

test("two-factor: a recovery code signs in once, and the count drops", async ({ page }) => {
  await submitPassword(page, persona("two-factor"), auditPassword());
  await page.getByRole("button", { name: /use a recovery code instead/i }).click();
  await page.locator("#code").fill(auditRecoveryCode());
  await page.locator("#code").press("Enter");
  await expect(page).not.toHaveURL(/\/login/);

  await openSecurity(page);
  await expect(page.getByText(/9 recovery codes left/i)).toBeVisible();
});

test("two-factor: turn off with the password, set up again, ten new codes", async ({ page }) => {
  await submitPassword(page, persona("two-factor"), auditPassword());
  await page.locator("#code").fill(await freshTotp(page, auditTotpSecret()));
  await page.locator("#code").press("Enter");
  await expect(page).not.toHaveURL(/\/login/);

  await openSecurity(page);
  await page.locator("#pw-2fa").fill(auditPassword());
  await page.getByRole("button", { name: /^turn off$/i }).click();
  await page.getByRole("button", { name: /set up two-factor/i }).click();
  await page.locator("#pw-2fa-start").fill(auditPassword());
  await page.getByRole("button", { name: /^continue$/i }).click();

  await page.getByText(/can't scan it/i).click();
  const secret = (await page.locator("details p").innerText()).replace(/\s/g, "");
  await page.locator("#totp").fill(totp(secret));
  await page.getByRole("button", { name: /^turn on$/i }).click();
  await expect(page.getByText(/save these now/i)).toBeVisible();
  await expect(page.getByText(/10 recovery codes left/i)).toBeVisible();
});

test("change password: the wrong current one is refused, the right one keeps you signed in", async ({ page }) => {
  await signIn(page, newcomer, resetPassword);
  await openPasswordForm(page);

  await page.locator("#current").fill("not-my-password-1");
  await page.locator("#next").fill(changedPassword);
  await page.locator("#confirm").fill(changedPassword);
  await page.getByRole("button", { name: /^save new password$/i }).click();
  await expect(page.getByRole("alert").filter({ hasText: /current password is incorrect/i })).toBeAttached();

  await page.locator("#current").fill(resetPassword);
  await page.getByRole("button", { name: /^save new password$/i }).click();
  await expect(page.getByRole("status").filter({ hasText: /password changed/i })).toBeAttached();
  await expect(nameShown(page, /nkechi/i)).toBeVisible();
});

test("download my data gives every section and no password", async ({ page }) => {
  await signIn(page, newcomer, changedPassword);
  await openSecurity(page);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /download my data/i }).click();
  const file = await (await download).path();
  const data = JSON.parse(readFileSync(file!, "utf8")) as Record<string, unknown>;
  for (const key of ["account", "addresses", "orders", "applications", "academy_registrations", "wishlist"]) {
    expect(data).toHaveProperty(key);
  }
  expect(JSON.stringify(data)).not.toMatch(/password/i);
});

test("deleting the account needs the password, signs out, and the account is gone", async ({ page }) => {
  await signIn(page, newcomer, changedPassword);
  await openSecurity(page);
  await page.getByRole("button", { name: /^delete my account$/i }).click();
  await page.getByLabel(/your password/i).fill(changedPassword);
  await page.getByRole("button", { name: /delete my account permanently/i }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("link", { name: /^sign in$/i }).first()).toBeVisible();

  await submitPassword(page, newcomer, changedPassword);
  await expect(page.getByText("Invalid email or password.")).toBeVisible();
});

// Fixed: a toast confirms the deletion on the home page.
test("P8-B-6: deleting an account ends with a confirmation", async ({ page }) => {
  const email = `audit-new-${stamp}-b6@kuyashfarms.test`;
  await signUp(page, email, firstPassword);
  await page.goto(await verificationLink(email));
  // Let the sign-in land before the next page load discards it.
  await expect(page.getByRole("heading", { name: /you're all set/i })).toBeVisible();
  await openSecurity(page);
  await page.getByRole("button", { name: /^delete my account$/i }).click();
  await page.getByLabel(/your password/i).fill(firstPassword);
  await page.getByRole("button", { name: /delete my account permanently/i }).click();
  await expect(page.getByText(/account (has been|was) deleted/i)).toBeVisible({ timeout: 5_000 });
});

test("P8-B-3: the forgot and reset pages promise the same link lifetime", async ({ page }) => {
  await page.goto("/forgot-password");
  await (await hydrated(page.locator("#email"))).fill(persona("customer"));
  await page.getByRole("button", { name: /send reset link/i }).click();
  // Each page renders after it loads: wait for a lifetime before reading it.
  await expect(page.locator("main")).toContainText(/an hour|three days/i);
  const forgot = (await page.locator("main").innerText()).match(/an hour|three days/i)?.[0];
  await page.goto(resetLinks(persona("customer")).at(-1)!);
  await expect(page.locator("main")).toContainText(/an hour|three days/i);
  const reset = (await page.locator("main").innerText()).match(/an hour|three days/i)?.[0];
  expect(forgot?.toLowerCase()).toBe(reset?.toLowerCase());
});

test.describe("open findings", () => {
  test.fail();




});

// Fixed (FINDINGS.md says when), so an ordinary test now.
test("P8-B-5: a Security error shows next to the form that caused it", async ({ page }) => {
  await signIn(page, persona("customer"), auditPassword());
  await openPasswordForm(page);
  await page.locator("#current").fill("not-my-password-1");
  await page.locator("#next").fill(changedPassword);
  await page.locator("#confirm").fill(changedPassword);
  await page.getByRole("button", { name: /^save new password$/i }).click();
  await expect(page.getByText(/current password is incorrect/i)).toBeInViewport({ timeout: 5_000 });
});

// Owner decision, 15 December 2026: "Sign out everywhere" in the Security tab.
test("sign out everywhere: another device is signed out, this one stays", async ({ page, browser }) => {
  const email = `audit-new-${stamp}-everywhere@kuyashfarms.test`;
  await signUp(page, email, firstPassword);
  await page.goto(await verificationLink(email));
  await expect(page.getByRole("heading", { name: /you're all set/i })).toBeVisible();

  const other = await browser.newContext({ baseURL: AUDIT_SITE_URL });
  const elsewhere = await other.newPage();
  await signIn(elsewhere, email, firstPassword);

  await openSecurity(page);
  await page.getByRole("button", { name: "Sign out everywhere else" }).click();
  await expect(page.getByRole("status").filter({ hasText: /other devices are signed out/i })).toBeVisible();
  expect(emailedSubjects(email)).toContain("You were signed out on your other devices");

  await elsewhere.goto("/profile");
  await expect(elsewhere.getByText(/sign in to manage your details/i)).toBeVisible({ timeout: 10_000 });
  await page.goto("/profile");
  await expect(page.getByRole("heading", { name: /sign-in and security/i })).toBeVisible();
  await other.close();
});
