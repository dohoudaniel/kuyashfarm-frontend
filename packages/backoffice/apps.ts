/**
 * Which screens each back-office app mounts (spec 23 §3, §9.3; spec 24 §3).
 *
 * The admin app has every screen. The staff app leaves out the ones only an
 * administrator may use: the Admin group, and the customer lists (Users and
 * Newsletter), which the owner made administrator-only on 10 December 2026.
 * The API refuses all of them to staff in any case (spec 24); leaving them
 * out of the app means staff never see a screen of refusals.
 */

import { ALL_SCREENS } from "./nav";

export const ADMINISTRATOR_SCREENS = [
  "/staff",
  "/distribution",
  "/settings",
  "/system",
  "/users",
  "/subscribers",
] as const;

export const ADMIN_APP_SCREENS: readonly string[] = ALL_SCREENS;

export const STAFF_APP_SCREENS: readonly string[] = ALL_SCREENS.filter(
  (screen) => !(ADMINISTRATOR_SCREENS as readonly string[]).includes(screen),
);

export type BackofficeAppName = "admin" | "staff";

export function screensFor(app: BackofficeAppName): readonly string[] {
  return app === "admin" ? ADMIN_APP_SCREENS : STAFF_APP_SCREENS;
}
