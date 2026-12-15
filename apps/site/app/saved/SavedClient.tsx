"use client";

/**
 * Everything this customer saved for later.
 *
 * Three states, and the empty one is the important one. A wishlist page that
 * says only "nothing saved" is a dead end — it tells somebody what they
 * already know and offers no way out of it. This one names the action that
 * fills it and links to the shop, because the page is most often reached by
 * somebody who has not used the feature yet.
 *
 * Reads from the same store as every heart on the site, so removing something
 * here updates the grid behind it without a refetch.
 */

import { useEffect, useRef, useState } from "react";
import { Heart, Loader2 } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

import { listWishlist, type WishlistItem } from "@kuyash/api/wishlist";
import { useWishlistStore } from "@/lib/store/useWishlistStore";
import { useAuth } from "@kuyash/auth/AuthContext";
import { SaveButton } from "@/components/shop/SaveButton";
import { Button, EmptyState, ProductCard, SectionHeader } from "@kuyash/ui";
import { DURATION, EASE } from "@/lib/motion";

export function SavedClient() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const savedSlugs = useWishlistStore((state) => state.saved);
  const loadStore = useWishlistStore((state) => state.load);

  /**
   * `null` means "not fetched yet"; an array means fetched, empty or not.
   *
   * There is deliberately no separate `loading` flag. The obvious shape — a
   * boolean flipped at the top of the effect — writes state synchronously
   * inside that effect, which is a documented cause of cascading renders and
   * is rejected by the linter. One nullable value carries both facts and is
   * only ever written from an async callback.
   */
  const [items, setItems] = useState<WishlistItem[] | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;

    let cancelled = false;
    void loadStore();
    listWishlist()
      .then((rows) => !cancelled && setItems(rows))
      // An empty array rather than staying null, or a failed request spins
      // for ever instead of showing the empty state.
      .catch(() => !cancelled && setItems([]));

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, loadStore]);

  /*
   * Filtered against the store rather than refetched.
   *
   * Un-saving something removes it from the store optimistically, so the card
   * leaves immediately — and `AnimatePresence` gets to animate it out, which a
   * refetch-and-replace would not.
   */
  const visible = (items ?? []).filter((item) => savedSlugs.has(item.product.slug));

  /*
   * Where focus goes when an un-saved product leaves (P8-C-11).
   *
   * The heart that had focus leaves with its card, and focus would fall to
   * the body, so a keyboard or screen-reader user starts again from the top.
   * It moves instead to the next product's heart (the previous one's at the
   * end of the list), or to the empty page's "Browse the shop".
   */
  const listRef = useRef<HTMLDivElement>(null);
  const focusAfterRemoval = useRef<{ removed: string; next: string | null } | null>(null);

  function rememberFocus(slug: string) {
    const index = visible.findIndex((item) => item.product.slug === slug);
    const neighbour = visible[index + 1] ?? visible[index - 1];
    focusAfterRemoval.current = { removed: slug, next: neighbour?.product.slug ?? null };
  }

  useEffect(() => {
    const pending = focusAfterRemoval.current;
    if (!pending) return;
    focusAfterRemoval.current = null;
    // Un-saving is optimistic, so this is the change it made; a product that
    // is still saved was not removed and keeps its own focus.
    if (savedSlugs.has(pending.removed) || !listRef.current) return;
    const target = pending.next
      ? Array.from(listRef.current.querySelectorAll<HTMLElement>("[data-saved-slug]"))
          .find((card) => card.dataset.savedSlug === pending.next)
          ?.querySelector<HTMLElement>("button[aria-pressed]")
      : listRef.current.querySelector<HTMLElement>("a[href]");
    target?.focus();
  }, [savedSlugs]);

  if (authLoading || (isAuthenticated && items === null)) {
    return (
      <main className="min-h-screen bg-cream pb-section pt-28">
        <div className="mx-auto max-w-content px-4 sm:px-6 lg:px-8">
          <SectionHeader as="h1" eyebrow="Your account" title="Saved for later" className="mb-8" />
          <div role="status" className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-body" aria-hidden />
            <span className="sr-only">Loading your saved items</span>
          </div>
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className="min-h-screen bg-cream pb-section pt-28">
        <div className="mx-auto max-w-md px-4 text-center">
          <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-pill bg-brand-bg text-label">
            <Heart className="h-6 w-6" aria-hidden />
          </span>
          <h1 className="mb-3 font-serif text-h3 font-bold text-ink">Sign in to see your saved items</h1>
          <p className="mb-6 text-base text-body">
            Saved products follow your account, so they are there on your phone as well as here.
          </p>
          <Button href="/login?next=/saved">Sign in</Button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-cream pb-section pt-28">
      <div className="mx-auto max-w-content px-4 sm:px-6 lg:px-8">
        <SectionHeader
          as="h1"
          eyebrow="Your account"
          title="Saved for later"
          lead={
            visible.length === 0
              ? "Nothing saved yet."
              : `${visible.length} ${visible.length === 1 ? "product" : "products"}.`
          }
          className="mb-8"
        />

        <div ref={listRef}>
          {visible.length === 0 ? (
            // Not a dead end: names the action that fills this page.
            <EmptyState
              icon={Heart}
              title="Tap the heart on any product to keep it here for next time."
              action={{ label: "Browse the shop", href: "/categories" }}
            />
          ) : (
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
              <AnimatePresence mode="popLayout">
                {visible.map((item) => (
                  <motion.li
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ duration: DURATION.base, ease: EASE.out }}
                    className="relative"
                    data-saved-slug={item.product.slug}
                  >
                    <ProductCard product={item.product} headingLevel="h2" className="h-full" />
                    {/* Above the card's stretched link, so it stays its own target. */}
                    <SaveButton
                      slug={item.product.slug}
                      productName={item.product.name}
                      className="absolute right-2 top-2 z-10 shadow-sm"
                      onToggle={(wasSaved) => {
                        if (wasSaved) rememberFocus(item.product.slug);
                      }}
                    />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}
