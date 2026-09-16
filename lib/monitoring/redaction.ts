/**
 * Keep personal data and credentials out of error reports.
 *
 * Mirrors `core/redaction.py` on the API, rule for rule, so the two halves of
 * one incident are scrubbed the same way.
 *
 * `sendDefaultPii: false` is not enough on its own in a browser either. It
 * stops the SDK attaching the visitor's IP and cookies, but the most sensitive
 * thing on this site travels as an ordinary string that Sentry records by
 * default: **the page URL.** Several URLs here are credentials or personal
 * data —
 *
 *   /verify-email?uid=…&token=…      signs its holder in, once
 *   /reset-password?uid=…&token=…    sets a new password
 *   /newsletter/confirm?t=…          confirms a subscription
 *   /orders/KF-…?email=…             a guest's proof of which order is theirs
 *
 * — and every error on those pages, every navigation breadcrumb leading to
 * them, and every failed `fetch` breadcrumb would carry them to a third party.
 */

const EMAIL = /(?<![\w.+-])([\w.+-])[\w.+-]*@((?:[\w-]+\.)+[A-Za-z]{2,})/g;
const JWT = /\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/g;
const SENSITIVE_PARAMS =
  /([?&](?:token|uid|t|email|code|password|refresh|access_token)=)[^&#\s"']*/gi;

export const REDACTED = "[redacted]";

/** Scrub emails, bearer tokens and credential-bearing query parameters. */
export function redact(text: string): string {
  if (!text) return text;
  return text
    .replace(SENSITIVE_PARAMS, (_match, prefix: string) => `${prefix}${REDACTED}`)
    .replace(JWT, REDACTED)
    .replace(EMAIL, (_match, first: string, domain: string) => `${first}***@${domain}`);
}

/**
 * Deep enough for an event's frames and breadcrumbs; bounded so a cyclic or
 * pathological structure cannot hang the page that is already failing.
 */
const MAX_DEPTH = 12;

export function redactStructure<T>(value: T, depth = 0): T {
  if (depth > MAX_DEPTH) return value;
  if (typeof value === "string") return redact(value) as T;
  if (Array.isArray(value)) return value.map((item) => redactStructure(item, depth + 1)) as T;
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) out[key] = redactStructure(item, depth + 1);
    return out as T;
  }
  return value;
}
