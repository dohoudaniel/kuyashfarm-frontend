/**
 * Where the local audit stack is (`product-docs/guides/AUDIT_LOCAL_STACK.md`).
 * Shared by `playwright.audit.config.ts` and the audit specs.
 */

export const AUDIT_SITE_URL = (process.env.AUDIT_SITE_URL ?? "http://127.0.0.1:3005").replace(/\/$/, "");
export const AUDIT_API_URL = (process.env.AUDIT_API_URL ?? "http://127.0.0.1:8020/api/v1").replace(/\/$/, "");
export const AUDIT_MAIL_DIR = process.env.AUDIT_MAIL_DIR ?? "/tmp/kuyash-audit-mail";

/** The three apps, as the audit builds were given them (`ADMIN_APP_URL` and so on). */
export const AUDIT_ADMIN_URL = (process.env.AUDIT_ADMIN_URL ?? "http://127.0.0.1:3011").replace(/\/$/, "");
export const AUDIT_STAFF_URL = (process.env.AUDIT_STAFF_URL ?? "http://127.0.0.1:3012").replace(/\/$/, "");
export const AUDIT_DRIVER_URL = (process.env.AUDIT_DRIVER_URL ?? "http://127.0.0.1:3013").replace(/\/$/, "");
