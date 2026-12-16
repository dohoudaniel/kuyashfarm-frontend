import type { LucideIcon } from "lucide-react";
import { Briefcase, GraduationCap, Heart, House, Package, ShoppingBag, UserRound } from "lucide-react";

/**
 * The customer area's places, shared by the sidebar and the phone tab bar.
 *
 * Some still point at pages outside the shell (the market, orders, saved,
 * classes and settings keep the public chrome until each is rebuilt for it);
 * the links are right either way.
 */

export type AccountPlace = "home" | "market" | "orders" | "saved" | "classes" | "business" | "settings";

export interface AccountLink {
  id: AccountPlace;
  label: string;
  href: string;
  icon: LucideIcon;
  /** Paths that count as this place, for `aria-current`. */
  matches: string[];
}

const LINKS: Record<AccountPlace, AccountLink> = {
  home: { id: "home", label: "Home", href: "/account", icon: House, matches: ["/account"] },
  market: { id: "market", label: "Market", href: "/market", icon: ShoppingBag, matches: ["/market", "/categories", "/shop"] },
  orders: { id: "orders", label: "Orders", href: "/orders", icon: Package, matches: ["/orders"] },
  saved: { id: "saved", label: "Saved", href: "/saved", icon: Heart, matches: ["/saved"] },
  classes: { id: "classes", label: "My classes", href: "/academy/dashboard", icon: GraduationCap, matches: ["/academy/dashboard"] },
  business: { id: "business", label: "Wholesale and distribution", href: "/profile#business", icon: Briefcase, matches: [] },
  settings: { id: "settings", label: "Profile and settings", href: "/profile", icon: UserRound, matches: ["/profile"] },
};

/** The sidebar, in groups. The first group has no heading. */
export const SIDEBAR_GROUPS: { heading: string | null; links: AccountLink[] }[] = [
  { heading: null, links: [LINKS.home] },
  { heading: "Shop", links: [LINKS.market, LINKS.orders, LINKS.saved] },
  { heading: "Learn", links: [LINKS.classes] },
  { heading: "Business", links: [LINKS.business] },
  { heading: "Account", links: [LINKS.settings] },
];

/**
 * The phone tab bar: five places a thumb reaches. Saved, business and the
 * public site sit on the Account tab.
 */
export const TAB_LINKS: AccountLink[] = [
  LINKS.home,
  { ...LINKS.market, label: "Shop" },
  LINKS.orders,
  { ...LINKS.classes, label: "Academy" },
  { ...LINKS.settings, label: "Account", matches: ["/profile", "/saved"] },
];

export function isCurrent(link: AccountLink, pathname: string): boolean {
  return link.matches.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/** "Retail account", from the account type the API sends. */
export function accountTypeLabel(type: string | undefined): string {
  switch (type) {
    case "DISTRIBUTOR_VERIFIED":
      return "Distributor account";
    case "WHOLESALE_VERIFIED":
      return "Wholesale account";
    // Applying is not a discount: a pending account still pays retail.
    case "DISTRIBUTOR_PENDING":
      return "Retail, distributor application in review";
    case "WHOLESALE_PENDING":
      return "Retail, wholesale application in review";
    default:
      return "Retail account";
  }
}
