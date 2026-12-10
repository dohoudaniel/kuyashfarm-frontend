/**
 * Back-office accounts for tests, with the abilities `/auth/me/` returns for
 * each role (spec 24 §4; the backend's `ROLE_ABILITIES` in core/rbac.py).
 * `abilities.test.ts` checks these lists against the backend when it is
 * checked out beside this repository.
 */

import { ABILITIES, type Ability } from "@kuyash/auth/abilities";

export const STAFF_ABILITIES: Ability[] = [
  "orders.view",
  "orders.update",
  "catalog.edit",
  "inventory.manage",
  "applications.review",
  "distribution.view",
  "academy.manage",
  "website.edit",
  "analytics.operations",
  "settings.view",
  "drivers.view",
  "delivery.plan",
];

/** Everything except driving: an administrator is not a driver by role. */
export const ADMIN_ABILITIES: Ability[] = ABILITIES.filter((ability) => ability !== "delivery.drive");

export function staffUser<T extends object>(extra?: T) {
  return { role: "STAFF" as const, abilities: STAFF_ABILITIES, apps: ["staff"], ...extra };
}

export function adminUser<T extends object>(extra?: T) {
  return { role: "ADMIN" as const, abilities: ADMIN_ABILITIES, apps: ["admin"], ...extra };
}

/** The abilities `/auth/me/` returns for a role, and the apps it belongs in. */
export function abilitiesOf(role: string): Ability[] {
  if (role === "ADMIN") return ADMIN_ABILITIES;
  if (role === "STAFF") return STAFF_ABILITIES;
  return [];
}

export function appsOf(role: string): string[] {
  if (role === "ADMIN") return ["admin"];
  if (role === "STAFF") return ["staff"];
  return [];
}
