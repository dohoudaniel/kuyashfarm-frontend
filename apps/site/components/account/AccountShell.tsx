"use client";

/**
 * The frame for every page in the signed-in customer area (owner, 16 December
 * 2026): the sidebar on a wide screen, the tab bar on a phone, the top bar on
 * both. Mounted by `SiteChrome` in place of the public header and footer, so
 * it persists across moves inside the area like the public header does.
 */

import { useEffect } from "react";

import { useAuth } from "@kuyash/auth/AuthContext";
import { useCartStore } from "@kuyash/site-kit/store/useCartStore";

import CartDrawer from "@/components/cart/CartDrawer";
import { useCartDrawer } from "@/lib/store/useCartDrawer";

import { AccountAreaProvider, InShell } from "./AccountContext";
import { AccountSidebar } from "./AccountSidebar";
import { AccountTabBar } from "./AccountTabBar";
import { AccountTopBar } from "./AccountTopBar";

export function AccountShell({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const loadCart = useCartStore((state) => state.load);
  const isCartOpen = useCartDrawer((state) => state.isOpen);
  const closeCart = useCartDrawer((state) => state.close);

  // The public header loads the cart for its badge; in here nothing else does.
  useEffect(() => {
    void loadCart();
  }, [isAuthenticated, loadCart]);

  return (
    <AccountAreaProvider signedIn={isAuthenticated}>
      <div className="min-h-dvh bg-canvas lg:flex">
        <AccountSidebar className="hidden lg:flex" />
        <div className="flex min-w-0 flex-1 flex-col">
          <AccountTopBar />
          {/* `tabIndex={-1}` so the skip link moves focus here. Room at the
              foot for the phone tab bar. */}
          <div id="main-content" tabIndex={-1} className="flex-1 pb-28 outline-none lg:pb-0">
            <InShell.Provider value={true}>{children}</InShell.Provider>
          </div>
        </div>
        <AccountTabBar className="lg:hidden" />
      </div>
      <CartDrawer isOpen={isCartOpen} onClose={closeCart} />
    </AccountAreaProvider>
  );
}
