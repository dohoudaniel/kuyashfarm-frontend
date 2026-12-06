import type { User } from "@/lib/api/types";

export interface NavItem {
  label: string;
  href: string;
}

export interface NavWorkMenuProps {
  pathname: string;
  services: NavItem[];
  projects: NavItem[];
}

/**
 * The signed-in user is the API's `User` (from `/auth/me/`, via `useAuth`),
 * not DESIGN's browser-storage prototype. Distributor status comes from
 * `account_type`; the back-office link from `admin_url`, which the server
 * sends only to staff.
 */
export interface NavUserMenuProps {
  user: User;
  isBackOffice: boolean;
  onLogout: () => void;
}

export interface NavMobileMenuProps {
  isOpen: boolean;
  user: User | null;
  isBackOffice: boolean;
  /** Already resolved: `#anchor` entries are prefixed with `/` off the homepage. */
  navLinks: readonly NavItem[];
  services: NavItem[];
  projects: NavItem[];
  onClose: () => void;
  onLogout: () => void;
}
