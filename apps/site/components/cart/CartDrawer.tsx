"use client";

/**
 * Cart drawer.
 *
 * Every quantity change round-trips to the server, which clamps to available
 * stock and re-prices for the signed-in user. The prices shown are the
 * server's; nothing here multiplies anything.
 */

import { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import { Loader2, Minus, Plus, ShoppingBag, ShoppingBasket, Trash2, X } from "lucide-react";

import { useStoreConfig } from "@kuyash/site-kit/contact/StoreConfigContext";
import { EmptyState, Price, buttonClasses } from "@kuyash/ui";
import { DURATION, EASE } from "@/lib/motion";
import { useCartStore } from "@kuyash/site-kit/store/useCartStore";
import { formatPrice } from "@kuyash/ui/utils";

/** The quantity buttons: 44 px targets on the control border. */
const STEPPER =
  "flex min-h-11 min-w-11 items-center justify-center rounded-pill border border-control text-ink hover:bg-tone-neutral-bg disabled:opacity-50";

/** A decimal string from the API in kobo, so the difference is exact. */
function kobo(amount: string): number | null {
  const value = Number(amount);
  return Number.isFinite(value) ? Math.round(value * 100) : null;
}

/**
 * The free-delivery line, from the store's own threshold (`/config/`), or
 * null when there is no threshold to quote. A shipping rule may set a
 * different threshold for one state; checkout quotes the exact figure.
 */
export function freeDeliveryLine(subtotal: string, threshold: string | undefined): string | null {
  if (!threshold) return null;
  const limit = kobo(threshold);
  const have = kobo(subtotal);
  if (limit === null || have === null || limit <= 0) return null;
  if (have >= limit) return "Your cart qualifies for free delivery.";
  return `Add ${formatPrice((limit - have) / 100)} more for free delivery.`;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export function CartDrawer({ isOpen, onClose }: Props) {
  const reduced = useReducedMotion();
  const { cart, isLoading, isMutating, error, load, updateQuantity, remove } = useCartStore();

  useEffect(() => {
    if (isOpen) void load();
  }, [isOpen, load]);

  // Escape closes, and the body stops scrolling behind the panel.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  const config = useStoreConfig();
  const items = cart?.items ?? [];
  const freeDelivery = cart ? freeDeliveryLine(cart.subtotal, config?.free_shipping_threshold) : null;

  return (
    /*
     * `AnimatePresence` rather than an early `return null`, so the drawer can
     * animate *out*. Unmounting immediately is why it used to vanish — the
     * panel appearing instantly is tolerable, but a panel that disappears
     * between frames loses the connection between the cart and the button
     * that opened it, and the customer has to re-orient.
     */
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.button
            type="button"
            aria-label="Close cart"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: DURATION.base, ease: EASE.out }}
            className="absolute inset-0 bg-black/50"
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Shopping cart"
            // Slides from the edge it is attached to. Reduced motion gets a
            // fade in place — the panel still arrives, nothing travels.
            initial={reduced ? { opacity: 0 } : { x: "100%" }}
            animate={reduced ? { opacity: 1 } : { x: 0 }}
            exit={reduced ? { opacity: 0 } : { x: "100%" }}
            transition={{ duration: DURATION.slow, ease: EASE.out }}
            className="relative flex h-full w-full max-w-md flex-col bg-white shadow-dropdown"
          >
        <header className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="text-h4 font-semibold text-ink">
            Your cart {cart ? `(${cart.item_count})` : ""}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-pill text-body hover:bg-tone-neutral-bg hover:text-ink"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </header>

        {error && (
          <p role="alert" className="border-b border-border bg-tone-warning-bg px-6 py-3 text-small text-tone-warning">
            {error}
          </p>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {isLoading && !cart ? (
            <div className="flex h-full items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-body" aria-label="Loading your cart" />
            </div>
          ) : items.length === 0 ? (
            <div
              className="flex h-full items-center justify-center"
              // Following "Browse the shop" closes the drawer. EmptyState's
              // link takes no handler of its own, so the click is caught here.
              onClick={(event) => {
                if ((event.target as HTMLElement).closest("a")) onClose();
              }}
            >
              <EmptyState
                icon={ShoppingBag}
                title="Your cart is empty."
                description="Everything for sale, with today's prices, is in the shop."
                action={{ label: "Browse the shop", href: "/categories" }}
                className="w-full"
              />
            </div>
          ) : (
            <ul className="space-y-4">
              {items.map((item) => (
                <li key={item.id} className="flex gap-3 border-b border-border pb-4">
                  {/* The real photograph. This was `/icons/file.svg` — the
                      grey document icon that ships with create-next-app —
                      rendered for every line in the cart, because the API
                      never sent an image. A cart of unrecognisable grey
                      squares is a cart people abandon. */}
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-input bg-mist">
                    {item.image ? (
                      <Image
                        src={item.image}
                        alt=""
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-label">
                        <ShoppingBasket className="h-6 w-6" aria-hidden />
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-small font-semibold text-ink">{item.product_name}</p>
                    <Price amount={item.unit_price} unit={item.unit} size="sm" />

                    <div className="mt-2 flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        disabled={isMutating}
                        onClick={() => void updateQuantity(item.id, item.quantity - 1)}
                        className={STEPPER}
                      >
                        <Minus className="h-4 w-4" aria-hidden />
                      </button>
                      <span className="w-8 text-center text-small tabular-nums text-ink">{item.quantity}</span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={isMutating || item.quantity >= item.available_stock}
                        onClick={() => void updateQuantity(item.id, item.quantity + 1)}
                        className={STEPPER}
                      >
                        <Plus className="h-4 w-4" aria-hidden />
                      </button>

                      <button
                        type="button"
                        aria-label={`Remove ${item.product_name}`}
                        disabled={isMutating}
                        onClick={() => void remove(item.id)}
                        className="ml-auto flex min-h-11 min-w-11 items-center justify-center rounded-pill text-tone-danger hover:bg-tone-danger-bg disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </button>
                    </div>

                    {item.quantity >= item.available_stock && (
                      <p className="mt-1 text-caption text-tone-warning">
                        That is all we have in stock.
                      </p>
                    )}
                  </div>

                  <p className="text-small font-semibold text-ink">{formatPrice(item.line_total)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <footer className="border-t border-border px-6 py-4">
            {freeDelivery && (
              <p className="mb-3 rounded-input bg-tone-success-bg px-3 py-2 text-small text-tone-success">
                {freeDelivery}
              </p>
            )}
            <div className="mb-1 flex justify-between text-base font-semibold text-ink">
              <span>Subtotal</span>
              <span>{formatPrice(cart?.subtotal ?? "0")}</span>
            </div>
            <p className="mb-4 text-caption text-body">
              Delivery and VAT are calculated at checkout.
            </p>
            <Link
              href="/checkout"
              onClick={onClose}
              className={buttonClasses({ variant: "primary", size: "lg", className: "w-full" })}
            >
              Checkout
            </Link>
          </footer>
        )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

export default CartDrawer;
