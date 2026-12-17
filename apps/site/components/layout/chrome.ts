/**
 * Which chrome a page gets.
 *
 * - `bare`: the back office and the driver's round bring their own.
 * - `customer`: the signed-in customer area (owner, 16 December 2026): a
 *   sidebar, a top bar and a phone tab bar instead of the public header and
 *   footer.
 * - `public`: the public header and footer.
 *
 * A customer page keeps the shell while the session is still being restored
 * (`unknown`), so a signed-in customer reloading it never sees the public
 * header flash first. Once it is clear nobody is signed in (`out`), the page
 * falls back to the public chrome and shows its own sign-in prompt.
 */

export type Chrome = "bare" | "customer" | "public";
export type Session = "in" | "out" | "unknown";

const BARE = ["/admin", "/driver"];

/**
 * Pages in the customer area. Each page joins when it is rebuilt for the
 * shell; until then it keeps the public chrome it was designed for.
 *
 * `depth` is how many path segments below `path` also join: `/shop` alone is
 * the in-app market (the category and product pages are still the public
 * ones), and `/orders` takes each order but not its printable receipt.
 */
export const CUSTOMER_AREA: { path: string; depth: number | "any" }[] = [
  { path: "/account", depth: "any" },
  { path: "/shop", depth: 0 },
  { path: "/orders", depth: 1 },
  // Checkout and its confirmation (part D); deeper paths stay public.
  { path: "/checkout", depth: 1 },
  // Profile and settings (part E).
  { path: "/profile", depth: 0 },
  // Saved and My classes (part F). The rest of /academy stays public.
  { path: "/saved", depth: 0 },
  { path: "/academy/dashboard", depth: 0 },
];

function within(pathname: string, path: string, depth: number | "any"): boolean {
  if (pathname === path) return true;
  if (!pathname.startsWith(`${path}/`)) return false;
  if (depth === "any") return true;
  const below = pathname.slice(path.length + 1).split("/").filter(Boolean).length;
  return below <= depth;
}

export function inCustomerArea(pathname: string): boolean {
  return CUSTOMER_AREA.some(({ path, depth }) => within(pathname, path, depth));
}

export function chromeFor(pathname: string, session: Session): Chrome {
  if (BARE.some((prefix) => within(pathname, prefix, "any"))) return "bare";
  if (inCustomerArea(pathname) && session !== "out") return "customer";
  return "public";
}
