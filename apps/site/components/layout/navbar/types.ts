import type { User } from "@kuyash/api/types";
import type { NavSection, ResolvedNavEntry } from "./model";

export interface NavItem {
  label: string;
  href: string;
}

export interface NavMenuProps {
  /** The panel's id, for the button's `aria-controls`. */
  id: string;
  label: string;
  /** Shown with the label at the top of the panel when set. */
  description?: string;
  sections: NavSection[];
  pathname: string;
  /** False on a 404 and before hydration: then nothing is marked current (D-28). */
  showActive: boolean;
  isOpen: boolean;
  onToggle: () => void;
  /** Opens this menu (and closes any other); used when the mouse moves over it. */
  onOpen: () => void;
  onClose: () => void;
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
  /** The panel's id, for the menu button's `aria-controls`. */
  id: string;
  isOpen: boolean;
  user: User | null;
  isBackOffice: boolean;
  entries: ResolvedNavEntry[];
  pathname: string;
  showActive: boolean;
  onClose: () => void;
  onLogout: () => void;
}
