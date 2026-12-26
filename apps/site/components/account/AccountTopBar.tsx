"use client";

/**
 * The slim bar above every page in the customer area: the brand on a phone
 * (where there is no sidebar), then notifications and the cart.
 *
 * Search joins when the in-app market does; until then the market is a tab
 * and a sidebar link away.
 */

import Link from "next/link";
import { ShoppingCart } from "lucide-react";

import { BrandLeaf } from "@kuyash/ui";
import { NotificationBell } from "@kuyash/site-kit/notifications/NotificationBell";
import { useCartStore } from "@kuyash/site-kit/store/useCartStore";

import { useCartDrawer } from "@/lib/store/useCartDrawer";

export function AccountTopBar() {
  const count = useCartStore((state) => state.cart?.item_count ?? 0);
  const openCart = useCartDrawer((state) => state.open);
  const counted = `${count} ${count === 1 ? "item" : "items"}`;

  return (
    <header className="sticky top-0 z-30 flex min-h-16 items-center gap-2 border-b border-border bg-white py-2.5 pr-3 pl-4 lg:px-8">
      <Link
        href="/account"
        className="flex min-h-11 items-center gap-2 rounded-input py-1 font-serif text-h4 font-bold text-label focus-visible:outline-2 focus-visible:outline-action lg:hidden"
      >
        <BrandLeaf className="h-5 w-5" aria-hidden />
        Kuyash
      </Link>
      <div className="flex-1" />
      <NotificationBell />
      <button
        type="button"
        onClick={openCart}
        aria-label={count > 0 ? `Cart, ${counted}` : "Cart, empty"}
        className="relative flex h-11 w-11 items-center justify-center rounded-input text-ink transition-colors hover:bg-brand-bg focus-visible:outline-2 focus-visible:outline-action"
      >
        <ShoppingCart className="h-5 w-5" aria-hidden />
        {count > 0 && (
          <span
            aria-hidden
            className="absolute top-1 right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-pill bg-primary px-1 text-caption font-bold text-white"
          >
            {count}
          </span>
        )}
      </button>
    </header>
  );
}
