/**
 * What an account may do, as the API says (spec 24, RB-6).
 *
 * `/auth/me/` returns `abilities`, worked out from the account's role by the
 * backend's `core/rbac.py`. The back office reads them to decide which
 * screens, links and buttons to show, instead of asking whether the role is
 * "ADMIN". The API enforces every one on its own: hiding a button here is
 * courtesy, never the control.
 *
 * The names mirror the backend's `Ability` enum exactly;
 * `apps/site/tests/abilities.test.ts` fails when the two drift.
 */

export const ABILITIES = [
  "orders.view",
  "orders.update",
  "orders.refund",
  "payments.reconcile",
  "catalog.edit",
  "catalog.set_price",
  "inventory.manage",
  "applications.review",
  "applications.decide",
  "distribution.view",
  "distribution.edit",
  "academy.manage",
  "website.edit",
  "customers.view",
  "users.manage",
  "staff.invite",
  "analytics.operations",
  "analytics.finance",
  "settings.view",
  "settings.edit",
  "system.view",
  "drivers.view",
  "drivers.manage",
  "delivery.plan",
  "delivery.drive",
] as const;

export type Ability = (typeof ABILITIES)[number];

/** True when the account holds `ability`. No account, or no list, holds nothing. */
export function holds(
  user: { abilities?: readonly string[] } | null | undefined,
  ability: Ability,
): boolean {
  return Boolean(user?.abilities?.includes(ability));
}
