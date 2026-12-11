/**
 * Where the local audit stack is (`product-docs/guides/AUDIT_LOCAL_STACK.md`).
 * Shared by `playwright.audit.config.ts` and the audit specs.
 */

export const AUDIT_SITE_URL = (process.env.AUDIT_SITE_URL ?? "http://127.0.0.1:3005").replace(/\/$/, "");
export const AUDIT_API_URL = (process.env.AUDIT_API_URL ?? "http://127.0.0.1:8020/api/v1").replace(/\/$/, "");
export const AUDIT_MAIL_DIR = process.env.AUDIT_MAIL_DIR ?? "/tmp/kuyash-audit-mail";
