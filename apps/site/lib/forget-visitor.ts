/**
 * Clears what one person leaves in the browser, when they sign out (A4
 * FSEC-12). The next person at a shared computer starts with nothing of
 * theirs: not the products they looked at, nor the email of an order or a
 * booking they made as a guest.
 *
 * Anything new the site keeps in storage or in a store belongs here too.
 */
import { forgetGuestOrder } from "@kuyash/api/guest-order";
import { forgetRegistration } from "@kuyash/api/guest-registration";
import { forgetPendingPayment, pendingPayment } from "@kuyash/api/pending-payment";
import { useCartStore } from "@kuyash/site-kit/store/useCartStore";

import { clearRecentlyViewed } from "@/lib/recently-viewed";
import { useWishlistStore } from "@/lib/store/useWishlistStore";

export function forgetVisitor(): void {
  useWishlistStore.getState().clear();
  useCartStore.getState().reset();
  clearRecentlyViewed();
  forgetGuestOrder();
  forgetRegistration();
  const unpaid = pendingPayment();
  if (unpaid) forgetPendingPayment(unpaid);
}
