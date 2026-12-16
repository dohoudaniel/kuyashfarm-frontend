/**
 * The header's entries with the showcase lists filled in (HN-3).
 *
 * `NAV_LINKS` in `lib/constants.ts` is the fixed part; "divisions" and
 * "projects" come from the published records or the built-in lists. The
 * footer reads the same groups, so the two cannot drift apart.
 */

import { NAV_LINKS, NAV_PROJECTS_HEADING, NAV_SERVICES_HEADING, type NavLink } from "@/lib/constants";

export interface NavSection {
  /** Set for a sub-list inside a menu, e.g. "Coming soon". */
  heading?: string;
  links: NavLink[];
}

export type ResolvedNavEntry =
  | ({ kind: "link" } & NavLink)
  | { kind: "menu"; id: string; label: string; description?: string; sections: NavSection[] };

export function buildNav(services: NavLink[], projects: NavLink[]): ResolvedNavEntry[] {
  return NAV_LINKS.map((entry) => {
    if (!("items" in entry)) return { kind: "link", ...entry };

    // Consecutive fixed links share one section; each list is its own.
    const sections: NavSection[] = [];
    let run: NavLink[] | null = null;
    for (const item of entry.items) {
      if (item === "divisions" || item === "projects") {
        sections.push(
          item === "divisions"
            ? { heading: NAV_SERVICES_HEADING, links: services }
            : { heading: NAV_PROJECTS_HEADING, links: projects },
        );
        run = null;
      } else {
        if (!run) {
          run = [];
          sections.push({ links: run });
        }
        run.push(item);
      }
    }
    const id = `nav-menu-${entry.label.toLowerCase().replace(/[^a-z]+/g, "-")}`;
    return { kind: "menu", id, label: entry.label, description: entry.description, sections };
  });
}

/** The address without a trailing slash, so `/about/` is `/about`. */
function normalise(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

/**
 * How a link relates to the current address: "page" when it is the page,
 * "section" when the page is under its section (`/shop/...` for Shop), else
 * null. Exact addresses only, besides `section`: a prefix match is what lit
 * "Our work" on `/services/fish-farming/00` (D-28).
 */
export function linkState(link: NavLink, pathname: string): "page" | "section" | null {
  const path = normalise(pathname);
  if (path === link.href) return "page";
  if (link.section && (path === link.section || path.startsWith(`${link.section}/`))) return "section";
  return null;
}

/** Whether any link in a menu is the current page or its section. */
export function menuIsCurrent(sections: NavSection[], pathname: string): boolean {
  return sections.some((section) => section.links.some((link) => linkState(link, pathname) !== null));
}
