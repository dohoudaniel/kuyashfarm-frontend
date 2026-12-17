/**
 * Where an account goes after signing in on the site (SA-5, spec 23 §4).
 *
 * Administrators go to the admin app, staff to the staff app, drivers to the
 * driver app; an administrator or staff member who also drives lands on the
 * back office (owner's decision, 10 December 2026). Everyone else goes where
 * `?next=` says, or to their own Home (`CUSTOMER_HOME`) when it says nothing.
 *
 * The open-redirect fix (F7) holds: an absolute `next` is followed only when it
 * is on the person's own app, and that app's address comes from this build's
 * configuration, never from the link. Until an app's address is configured,
 * its accounts sign in on the site: administrators and staff land on the
 * site's own back office, `/admin` (owner, 17 December 2026), drivers and
 * customers on their Home. So the site can ship this before the apps are live.
 */

import { safeNext } from "./safe-redirect";

export type BackofficeApp = "admin" | "staff" | "driver";

/** Each app's origin, such as https://admin.kuyashfarm.com. Unset: not deployed. */
export type AppUrls = Partial<Record<BackofficeApp, string>>;

/** The back office first (decision 1), then the driver's round. */
const ORDER: BackofficeApp[] = ["admin", "staff", "driver"];

/** The site's own back office, mounted until the apps take over (SA-6). */
export const SITE_BACK_OFFICE = "/admin";

/** True for an administrator or member of staff (the API's `apps`). */
function worksInBackOffice(user: { apps?: string[] } | null | undefined): boolean {
  return Boolean(user?.apps?.some((app) => app === "admin" || app === "staff"));
}

/**
 * This build's app addresses. Each variable is named in full so Next inlines
 * it at build time (`packages/config/next.ts` PUBLIC_ENV).
 */
export function configuredAppUrls(): AppUrls {
  return {
    admin: process.env.ADMIN_APP_URL,
    staff: process.env.STAFF_APP_URL,
    driver: process.env.DRIVER_APP_URL,
  };
}

/**
 * The origin an app address names, or null unless it is exactly an http(s)
 * origin. An address with a path is refused rather than trimmed: check-env
 * reports it, and nothing should quietly send people somewhere else.
 */
export function appOrigin(value: string | undefined): string | null {
  if (!value || !/^https?:\/\//i.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.pathname !== "/" || url.search || url.hash || url.username) return null;
    return url.origin;
  } catch {
    return null;
  }
}

const originOf = appOrigin;

/** The app this account belongs in, if that app is configured. */
export function homeApp(
  user: { apps?: string[] } | null | undefined,
  urls: AppUrls,
): BackofficeApp | null {
  const app = ORDER.find((name) => user?.apps?.includes(name));
  if (!app) return null;
  return originOf(urls[app]) ? app : null;
}

/** `/admin/orders?x=1` → `/orders?x=1`; `/admin` → `/`. Null when not under `prefix`. */
function under(path: string, prefix: string): string | null {
  if (path === prefix) return "/";
  if (path.startsWith(`${prefix}/`)) return path.slice(prefix.length);
  if (path.startsWith(`${prefix}?`) || path.startsWith(`${prefix}#`)) {
    return `/${path.slice(prefix.length)}`;
  }
  return null;
}

/**
 * Where to send this account after it signs in. A path on the site (for the
 * router), or an absolute URL on the account's own app (for a full page load).
 */
/**
 * Where a signed-in customer lands when nothing asked for somewhere else: their
 * own Home in the customer area, not the public home page (owner, 16 December
 * 2026). Also where a refused `next` goes.
 */
export const CUSTOMER_HOME = "/account";

export function destinationAfterSignIn(
  user: { apps?: string[] } | null | undefined,
  rawNext: string | null | undefined,
  urls: AppUrls,
): string {
  const app = homeApp(user, urls);
  if (!app) {
    const path = safeNext(rawNext);
    if (path !== "/") return path;
    return worksInBackOffice(user) ? SITE_BACK_OFFICE : CUSTOMER_HOME;
  }

  const origin = originOf(urls[app])!;
  const home = `${origin}/`;

  // An absolute `next` counts only on the person's own app.
  if (rawNext && /^https?:\/\//i.test(rawNext)) {
    try {
      const target = new URL(rawNext);
      return target.origin === origin ? target.href : home;
    } catch {
      return home;
    }
  }

  const path = safeNext(rawNext);
  if (path === "/") return home;

  // The site's back-office addresses, from links made before the apps.
  const backOffice = under(path, "/admin");
  if (backOffice !== null) return app === "driver" ? home : `${origin}${backOffice}`;

  const round = under(path, "/driver");
  if (round !== null) {
    const driverOrigin = user?.apps?.includes("driver") ? originOf(urls.driver) : null;
    return driverOrigin ? `${driverOrigin}${round}` : home;
  }

  // A shop page someone signed in to reach (their orders, saved items).
  return path;
}

/** True when `destination` needs a full page load rather than the router. */
export function leavesTheSite(destination: string): boolean {
  return /^https?:\/\//i.test(destination);
}

/**
 * The site's "Back office" link (SA-6): the person's own app once it is
 * configured, else the site's `/admin`. Not the API's `admin_url`: that names
 * Django's own admin, which production settings switch off, so it is null on
 * staging and production and the link vanished with it.
 */
export function backOfficeHref(
  // `admin_url` is accepted, as the user object carries it, and ignored.
  user: { apps?: string[]; admin_url?: string | null },
  urls: AppUrls,
): string | null {
  const app = homeApp(user, urls);
  if (app) return `${originOf(urls[app])}/`;
  return worksInBackOffice(user) ? SITE_BACK_OFFICE : null;
}

/** The app a destination is on, or null for the site or anywhere unknown. */
export function appOf(destination: string, urls: AppUrls): BackofficeApp | null {
  if (!leavesTheSite(destination)) return null;
  let origin: string;
  try {
    origin = new URL(destination).origin;
  } catch {
    return null;
  }
  return ORDER.find((app) => originOf(urls[app]) === origin) ?? null;
}

/**
 * The apps this account has besides `except`, that this build has an address
 * for, back office first: the hand-off card's "somewhere else" (SA-8f).
 */
export function otherApps(
  user: { apps?: string[] } | null | undefined,
  urls: AppUrls,
  except: BackofficeApp | null,
): { app: BackofficeApp; origin: string }[] {
  return ORDER.filter((app) => app !== except && user?.apps?.includes(app)).flatMap((app) => {
    const origin = originOf(urls[app]);
    return origin ? [{ app, origin }] : [];
  });
}
