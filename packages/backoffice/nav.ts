/**
 * The back office's navigation (Phase 7 step 6, BO-1;
 * `product-docs/14_BACK_OFFICE_SPEC.md`).
 *
 * Six groups, in the order the work happens. "Admin" is for administrators,
 * mirroring what the API enforces; hiding a link is not the control (see
 * `AdminGuard`). Analytics stays in "Today": staff have always seen it.
 *
 * On a phone, four screens are tabs and "More" opens every group.
 */

import {
  Activity,
  BarChart3,
  Boxes,
  Briefcase,
  ClipboardList,
  GraduationCap,
  Image as ImageIcon,
  Images,
  Mail,
  Map as MapIcon,
  Package,
  PenLine,
  SlidersHorizontal,
  Tags,
  TrendingUp,
  Truck,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";

import type { Ability } from "@kuyash/auth/abilities";

export interface AdminNavItem {
  /** The screen path: "/" for the overview, "/orders" and so on (see routing.tsx). */
  href: string;
  label: string;
  icon: LucideIcon;
  /**
   * The ability that opens this screen (spec 24 §4, RB-6): the one the API
   * asks of the screen's own list. Without it the link is hidden and the
   * screen says it is not part of the role.
   */
  ability: Ability;
}

export interface AdminNavGroup {
  title: string;
  items: AdminNavItem[];
}

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    title: "Today",
    items: [
      { href: "/", label: "Overview", icon: BarChart3, ability: "analytics.operations" },
      { href: "/orders", label: "Orders", icon: ClipboardList, ability: "orders.view" },
      { href: "/delivery", label: "Delivery", icon: Truck, ability: "delivery.plan" },
      { href: "/analytics", label: "Analytics", icon: TrendingUp, ability: "analytics.finance" },
    ],
  },
  {
    title: "Catalogue",
    items: [
      { href: "/products", label: "Products and photos", icon: ImageIcon, ability: "catalog.edit" },
      { href: "/categories", label: "Categories", icon: Tags, ability: "catalog.edit" },
      { href: "/inventory", label: "Inventory", icon: Boxes, ability: "inventory.manage" },
    ],
  },
  {
    title: "Customers",
    items: [
      // Customer lists are an administrator's (spec 24, decision 3); staff
      // still see the customer on an order.
      { href: "/users", label: "Users", icon: Users, ability: "customers.view" },
      { href: "/applications", label: "Applications", icon: Package, ability: "applications.review" },
      { href: "/subscribers", label: "Newsletter", icon: Mail, ability: "customers.view" },
    ],
  },
  {
    title: "Academy",
    items: [{ href: "/academy", label: "Academy", icon: GraduationCap, ability: "academy.manage" }],
  },
  {
    title: "Website",
    items: [
      { href: "/showcase", label: "Services and projects", icon: Briefcase, ability: "website.edit" },
      { href: "/photos", label: "Site photos", icon: Images, ability: "website.edit" },
      { href: "/blog", label: "Blog", icon: PenLine, ability: "website.edit" },
    ],
  },
  {
    title: "Admin",
    items: [
      { href: "/staff", label: "Staff", icon: UserCog, ability: "staff.invite" },
      { href: "/distribution", label: "Tiers and states", icon: MapIcon, ability: "distribution.edit" },
      { href: "/settings", label: "Settings", icon: SlidersHorizontal, ability: "settings.edit" },
      { href: "/system", label: "System", icon: Activity, ability: "system.view" },
    ],
  },
];

const byHref = new Map(ADMIN_NAV.flatMap((group) => group.items).map((item) => [item.href, item]));

/**
 * The phone's tabs (spec 23 SA-7, approved): Today, Orders, Products and
 * Customers, then More. Each keeps its ability, so staff, who have no
 * customer list, get three tabs and More. Delivery and Inventory are in More.
 */
export const PHONE_TABS: (AdminNavItem & { tab: string })[] = [
  { href: "/", tab: "Today" },
  { href: "/orders", tab: "Orders" },
  { href: "/products", tab: "Products" },
  { href: "/users", tab: "Customers" },
].map(({ href, tab }) => ({ ...byHref.get(href)!, tab }));

/**
 * The groups this person may use, in this app: each link needs its ability.
 *
 * `mounted` says whether the app has a screen at all: the staff app leaves the
 * administrator's screens out (spec 23 §9.3, spec 24 §3), so their links are
 * not drawn there whoever is signed in. A group left empty is dropped.
 */
export function navFor(
  can: (ability: Ability) => boolean,
  mounted: (screen: string) => boolean = () => true,
): AdminNavGroup[] {
  return ADMIN_NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => can(item.ability) && mounted(item.href)),
  })).filter((group) => group.items.length > 0);
}

/** The ability a screen needs, by its top-level path ("/orders"), or null for one not in the menu. */
export function abilityFor(section: string): Ability | null {
  return byHref.get(section)?.ability ?? null;
}

/**
 * Screens switched off everywhere, on the site's /admin and in every app.
 *
 * Delivery plans runs for the driver app, which is suspended (owner, 15
 * December 2026): with no driver app nobody can take a run out, so the
 * screen, its menu link and the overview's runs are hidden. Orders are still
 * completed from the order screen. The code and the API stay; emptying this
 * list (and restoring the `delivery/page.tsx` routes) turns it back on.
 */
export const SUSPENDED_SCREENS: readonly string[] = ["/delivery"];

/** Every screen path in use, for an app that mounts them all. */
export const ALL_SCREENS: readonly string[] = ADMIN_NAV.flatMap((group) => group.items.map((item) => item.href)).filter(
  (screen) => !SUSPENDED_SCREENS.includes(screen),
);
