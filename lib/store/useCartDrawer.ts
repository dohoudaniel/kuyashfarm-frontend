/**
 * Whether the cart drawer is open.
 *
 * A store rather than the Navbar's local state, because more than the header
 * opens it: the "Added to cart" toast's "View cart" action does (SH-6), and the
 * chat launcher hides while it is open (SH-7, D-17). The drawer itself is still
 * mounted once, by the Navbar.
 */

import { create } from "zustand";

interface CartDrawerState {
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

export const useCartDrawer = create<CartDrawerState>((set) => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
}));
