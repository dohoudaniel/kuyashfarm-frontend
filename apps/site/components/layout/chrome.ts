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
 * `nested: false` takes the page alone: `/shop` is the in-app market, while
 * `/shop/<category>` and the product pages are still the public ones.
 */
export const CUSTOMER_AREA: { path: string; nested: boolean }[] = [
  { path: "/account", nested: true },
  { path: "/shop", nested: false },
];

function under(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function inCustomerArea(pathname: string): boolean {
  return CUSTOMER_AREA.some(({ path, nested }) => (nested ? under(pathname, path) : pathname === path));
}

export function chromeFor(pathname: string, session: Session): Chrome {
  if (BARE.some((prefix) => under(pathname, prefix))) return "bare";
  if (inCustomerArea(pathname) && session !== "out") return "customer";
  return "public";
}
