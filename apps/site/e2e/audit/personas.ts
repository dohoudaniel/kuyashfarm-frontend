import { createHmac } from "node:crypto";

import { expect, type Page } from "@playwright/test";

import { hydrated } from "../hydrated";

/**
 * The `seed_audit` personas and how to sign in as one (spec 25 §4).
 *
 * The password, two-factor secret and recovery code live in the backend's
 * seed file and reach the tests through the environment, never this repo.
 */

export function persona(name: string): string {
  return `audit-${name}@kuyashfarms.test`;
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set. Copy it from the backend's core/management/commands/seed_audit.py.`);
  }
  return value;
}

export const auditPassword = () => required("AUDIT_PASSWORD");
export const auditTotpSecret = () => required("AUDIT_TOTP_SECRET");
export const auditRecoveryCode = () => required("AUDIT_RECOVERY_CODE");

/** RFC 4648 base32, as authenticator apps and pyotp write secrets. */
function base32(secret: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const char of secret.replace(/=+$/, "").toUpperCase()) {
    const value = alphabet.indexOf(char);
    if (value < 0) throw new Error("A two-factor secret is base32.");
    bits += value.toString(2).padStart(5, "0");
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

/** The six-digit code an authenticator app shows for `secret` (RFC 6238, SHA-1, 30 s). */
export function totp(secret: string, at = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / 30)));
  const digest = createHmac("sha1", base32(secret)).update(counter).digest();
  const offset = digest[digest.length - 1]! & 0x0f;
  const value = (digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return value.toString().padStart(6, "0");
}

/** The last 30-second window a code was taken from, in this test process. */
let lastWindow = -1;

/**
 * A code the API will accept.
 *
 * The API refuses a code twice on the same account (replay protection), and
 * the personas share one secret, so a code from the window the last sign-in
 * used would be refused. Wait for a new window when needed, and for the next
 * one when this window is about to close.
 */
export async function freshTotp(page: Page, secret: string): Promise<string> {
  const now = () => Math.floor(Date.now() / 1000);
  while (Math.floor(now() / 30) === lastWindow || 30 - (now() % 30) < 5) {
    await page.waitForTimeout((30 - (now() % 30) + 1) * 1000);
  }
  lastWindow = Math.floor(now() / 30);
  return totp(secret);
}

/** The visible sign-in form, once React has it. */
export async function signInForm(page: Page, next?: string) {
  await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  const form = page.locator("form:visible").filter({ has: page.locator("#password") });
  await expect(form).toBeVisible();
  await hydrated(form.locator("#email"));
  return form;
}

/** Fill and send the email and password step. */
export async function submitPassword(page: Page, email: string, password: string, next?: string) {
  const form = await signInForm(page, next);
  await form.locator("#email").fill(email);
  await form.locator("#password").fill(password);
  await form.getByRole("button", { name: /^sign in$/i }).click();
}

/** Signed in, with no second step expected. */
export async function signIn(page: Page, email: string, password: string, next?: string) {
  await submitPassword(page, email, password, next);
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
}

/** Sign out through the account menu. */
export async function signOut(page: Page) {
  await page.getByRole("button", { name: /^[A-Z]{1,2} / }).first().click();
  await page.getByRole("button", { name: /^sign out$/i }).click();
  await expect(page.getByRole("link", { name: /^sign in$/i }).first()).toBeVisible();
}

/** Password, then the authenticator code, for the personas with two-factor on. */
export async function signInWithCode(page: Page, name: string, next?: string) {
  await submitPassword(page, persona(name), auditPassword(), next);
  const code = await hydrated(page.locator("#code"));
  await code.fill(await freshTotp(page, auditTotpSecret()));
  await code.press("Enter");
}
