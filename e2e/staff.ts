import { expect, type Page } from "@playwright/test";

import { hydrated } from "./hydrated";

/**
 * The back office's seeded accounts (backend `seed_e2e`) and how to sign in
 * as one. Shared by `back-office.spec.ts` and `accessibility.spec.ts`.
 * Test-only accounts on a local API; never a real person's.
 */

export const STAFF_PASSWORD = "AnE2eP4ssword!";
export const ADMIN = "e2e-admin@kuyashfarms.test";
export const DRIVER = "e2e-driver@kuyashfarms.test";

/**
 * Sign in and land somewhere.
 *
 * `next` is passed through the login URL rather than navigating afterwards.
 * Navigating separately races the sign-in request: `page.goto` starts a fresh
 * document load, which discards the in-memory access token before the response
 * that would have set it has arrived — and the test then fails on the login
 * page with an error about a missing heading.
 */
export async function signIn(page: Page, email: string, next = "/") {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);

  // `form:visible` because React can briefly hold both the outgoing and
  // incoming trees during a client-side navigation, so a plain selector
  // intermittently matches twice. Scoping to the form is not enough — the
  // duplicate moves up a level; visibility is what distinguishes them.
  const form = page.locator("form:visible").filter({ has: page.locator("#password") });
  await expect(form).toBeVisible();

  await (await hydrated(form.locator("#email"))).fill(email);
  await form.locator("#password").fill(STAFF_PASSWORD);
  await form.getByRole("button", { name: /^sign in$/i }).click();

  // Wait for the sign-in to actually land before anything else navigates.
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
}
