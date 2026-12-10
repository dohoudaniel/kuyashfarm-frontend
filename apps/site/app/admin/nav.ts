/**
 * The back office's navigation (Phase 7 step 6, BO-1;
 * `product-docs/14_BACK_OFFICE_SPEC.md`).
 *
 * Six groups, in the order the work happens. "Admin" is for administrators,
 * mirroring what the API enforces; hiding a link is not the control (see
 * `AdminGuard`). Analytics stays in "Today": staff have always seen it.
 *
 * On a phone, four screens are tabs (the warehouse and dispatch work) and
 * "More" opens every group.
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

export interface AdminNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export interface AdminNavGroup {
  title: string;
  /** Administrator-only, mirroring what the API enforces. */
  adminOnly?: boolean;
  items: AdminNavItem[];
}

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    title: "Today",
    items: [
      { href: "/admin", label: "Overview", icon: BarChart3 },
      { href: "/admin/orders", label: "Orders", icon: ClipboardList },
      { href: "/admin/delivery", label: "Delivery", icon: Truck },
      { href: "/admin/analytics", label: "Analytics", icon: TrendingUp },
    ],
  },
  {
    title: "Catalogue",
    items: [
      { href: "/admin/products", label: "Products and photos", icon: ImageIcon },
      { href: "/admin/categories", label: "Categories", icon: Tags },
      { href: "/admin/inventory", label: "Inventory", icon: Boxes },
    ],
  },
  {
    title: "Customers",
    items: [
      // Read-only, so staff as well as administrators. It shows nothing the
      // order screen does not already show about a customer.
      { href: "/admin/users", label: "Users", icon: Users },
      { href: "/admin/applications", label: "Applications", icon: Package },
      { href: "/admin/subscribers", label: "Newsletter", icon: Mail },
    ],
  },
  {
    title: "Academy",
    items: [{ href: "/admin/academy", label: "Academy", icon: GraduationCap }],
  },
  {
    title: "Website",
    items: [
      { href: "/admin/showcase", label: "Services and projects", icon: Briefcase },
      { href: "/admin/photos", label: "Site photos", icon: Images },
      { href: "/admin/blog", label: "Blog", icon: PenLine },
    ],
  },
  {
    title: "Admin",
    adminOnly: true,
    items: [
      { href: "/admin/staff", label: "Staff", icon: UserCog },
      { href: "/admin/distribution", label: "Tiers and states", icon: MapIcon },
      { href: "/admin/settings", label: "Settings", icon: SlidersHorizontal },
      { href: "/admin/system", label: "System", icon: Activity },
    ],
  },
];

const byHref = new Map(ADMIN_NAV.flatMap((group) => group.items).map((item) => [item.href, item]));

/** The phone's tabs: the screens used standing up, in the warehouse or on dispatch. */
export const PHONE_TABS: AdminNavItem[] = ["/admin", "/admin/orders", "/admin/delivery", "/admin/inventory"].map(
  (href) => byHref.get(href)!,
);

/** The groups this person may use. */
export function navFor(isAdministrator: boolean): AdminNavGroup[] {
  return ADMIN_NAV.filter((group) => !group.adminOnly || isAdministrator);
}

/**
 * Whether a link is the current screen: exact for the overview (or it would
 * be current on every page under /admin), the section and below otherwise.
 */
export function isCurrent(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin" || pathname === "/admin/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
