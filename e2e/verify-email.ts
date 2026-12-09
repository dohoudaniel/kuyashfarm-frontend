/**
 * Verify a freshly registered address the way a customer does: by the link in
 * the verification email.
 *
 * Since B3 an unverified account cannot sign in with a password, so a spec
 * that registers through the API and then signs in must verify first. The API
 * under test writes its mail to a directory (Django's file backend, enabled by
 * `EMAIL_BACKEND` and `EMAIL_FILE_PATH` on the API); this reads the newest
 * link sent to `email` from there and posts it to `auth/verify-email/`.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { expect, type APIRequestContext } from "@playwright/test";

const API = process.env.E2E_API_URL ?? "http://127.0.0.1:8000/api/v1";

/** Undo quoted-printable soft breaks and `=3D`, so the link reads whole. */
function unfold(raw: string): string {
  return raw.replace(/=\r?\n/g, "").replace(/=3D/gi, "=");
}

interface Link {
  uid: string;
  token: string;
  /** Encoded, as in the email; only when the link carries one (spec 17). */
  next?: string;
}

function findLink(dir: string, email: string): Link | null {
  const files = readdirSync(dir)
    .map((name) => join(dir, name))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  for (const file of files) {
    const text = unfold(readFileSync(file, "utf8"));
    // One file can hold several messages; take the one addressed to `email`.
    for (const message of text.split(/^-{70,}$/m).reverse()) {
      if (!new RegExp(`^To: ${email.replace(/[.+]/g, "\\$&")}$`, "mi").test(message)) continue;
      const match = message.match(
        /\/verify-email\?uid=([\w-]+)&(?:amp;)?token=([\w-]+)(?:&(?:amp;)?next=([^\s"'<>&]+))?/,
      );
      if (match) return { uid: match[1]!, token: match[2]!, ...(match[3] && { next: match[3] }) };
    }
  }
  return null;
}

/** The newest verification link sent to `email`, as the path a customer opens. */
export async function verificationLink(email: string): Promise<string> {
  const dir = mailDir();
  let link: Link | null = null;
  await expect
    .poll(() => (link = findLink(dir, email)), {
      message: `a verification email to ${email}`,
      timeout: 10_000,
    })
    .not.toBeNull();
  const { uid, token, next } = link!;
  return `/verify-email?uid=${uid}&token=${token}${next ? `&next=${next}` : ""}`;
}

function mailDir(): string {
  const dir = process.env.E2E_MAIL_DIR;
  if (!dir) {
    throw new Error(
      "E2E_MAIL_DIR is not set. Run the API with EMAIL_BACKEND=" +
        "django.core.mail.backends.filebased.EmailBackend and EMAIL_FILE_PATH=<dir>, " +
        "and pass the same <dir> to Playwright as E2E_MAIL_DIR.",
    );
  }
  return dir;
}

export async function verifyByEmail(request: APIRequestContext, email: string): Promise<void> {
  const dir = mailDir();

  let link: Link | null = null;
  await expect
    .poll(() => (link = findLink(dir, email)), {
      message: `a verification email to ${email}`,
      timeout: 10_000,
    })
    .not.toBeNull();

  const { uid, token } = link!;
  const verified = await request.post(`${API}/auth/verify-email/`, { data: { uid, token } });
  expect(verified.status()).toBe(200);
}

/** Subjects of every message sent to `email` so far, oldest first. */
export function emailedSubjects(email: string): string[] {
  const dir = mailDir();
  const to = new RegExp(`^To: ${email.replace(/[.+]/g, "\\$&")}$`, "mi");
  const files = readdirSync(dir)
    .map((name) => join(dir, name))
    .sort((a, b) => statSync(a).mtimeMs - statSync(b).mtimeMs);
  const subjects: string[] = [];
  for (const file of files) {
    for (const message of unfold(readFileSync(file, "utf8")).split(/^-{70,}$/m)) {
      if (!to.test(message)) continue;
      const subject = message.match(/^Subject: (.*)$/m);
      if (subject) subjects.push(subject[1]!.trim());
    }
  }
  return subjects;
}
