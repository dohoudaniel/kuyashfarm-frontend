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
 *
 * **Part F (16 December 2026).** The approved customer-area design makes it a
 * list: each product with its price and unit, "Add to cart" (or how many are
 * already in the cart), and Remove; "Add all in stock to cart" at the top; a
 * line saying what just happened.
 */

import { useContext, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Heart, Loader2, ShoppingBasket } from "lucide-react";

import { listWishlist, type WishlistItem } from "@kuyash/api/wishlist";
import { useWishlistStore } from "@/lib/store/useWishlistStore";
import { useCartStore } from "@kuyash/site-kit/store/useCartStore";
import { useAuth } from "@kuyash/auth/AuthContext";
import { Button, StockBadge, cx } from "@kuyash/ui";
import { formatPrice } from "@kuyash/ui/utils";
import { InShell } from "@/components/account/AccountContext";

export function SavedClient() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const savedSlugs = useWishlistStore((state) => state.saved);
  const loadStore = useWishlistStore((state) => state.load);
  const toggleSaved = useWishlistStore((state) => state.toggle);
  const cart = useCartStore((state) => state.cart);
  const addToCart = useCartStore((state) => state.add);
  const inShell = useContext(InShell);
  /** What the last press did, read out by the live region. */
  const [notice, setNotice] = useState("");
  const [adding, setAdding] = useState<string | null>(null);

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
          ?.querySelector<HTMLElement>("button[data-remove]")
      : listRef.current.querySelector<HTMLElement>("a[href]");
    target?.focus();
  }, [savedSlugs]);

  /** How many of this product are in the cart already. */
  function inCart(slug: string): number {
    return cart?.items.find((item) => item.product_slug === slug)?.quantity ?? 0;
  }

  async function addOne(item: WishlistItem) {
    setAdding(item.product.slug);
    const ok = await addToCart(item.product.slug, 1);
    setAdding(null);
    setNotice(ok ? `${item.product.name} added to your cart.` : `Could not add ${item.product.name}. Please try again.`);
  }

  const inStock = visible.filter((item) => item.product.stock_status !== "OUT_OF_STOCK");

  async function addAll() {
    setAdding("all");
    let added = 0;
    // One at a time: each response is the whole cart, and the last one wins.
    for (const item of inStock) {
      if (await addToCart(item.product.slug, 1)) added += 1;
    }
    setAdding(null);
    setNotice(
      added === inStock.length
        ? `Added ${added} ${added === 1 ? "product" : "products"} to your cart.`
        : `Added ${added} of ${inStock.length} products. Some could not be added; try them one by one.`,
    );
  }

  const mainClass = cx("min-h-screen", !inShell && "bg-cream pb-section pt-28");
  const container = "mx-auto flex max-w-4xl flex-col gap-5 px-4 pt-6 pb-12 sm:px-6 lg:px-8 lg:pt-8";

  if (authLoading || (isAuthenticated && items === null)) {
    return (
      <main className={mainClass}>
        <div className={container}>
          <h1 className="font-serif text-h2 font-bold text-ink">Saved for later</h1>
          <div role="status" className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 motion-safe:animate-spin text-body" aria-hidden />
            <span className="sr-only">Loading your saved items</span>
          </div>
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className={mainClass}>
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
    <main className={mainClass}>
      <div className={container}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-h2 font-bold text-ink">Saved for later</h1>
            <p className="mt-1 text-base text-body">
              {visible.length === 0
                ? "Products you keep for later show here."
                : `${visible.length} ${visible.length === 1 ? "product" : "products"} you kept for next time. Prices are today's.`}
            </p>
          </div>
          {inStock.length > 0 && (
            <Button onClick={() => void addAll()} loading={adding === "all"}>
              Add all in stock to cart
            </Button>
          )}
        </div>

        {/* Announced only: the list itself shows what changed (the count beside the
            price, the row gone), and a visible empty line here left a gap. */}
        <p aria-live="polite" className="sr-only">
          {notice}
        </p>

        <div ref={listRef}>
          {visible.length === 0 ? (
            // Not a dead end: names the action that fills this page.
            <section className="flex flex-col items-start gap-3 rounded-card border border-border bg-white p-8">
              <h2 className="font-serif text-h4 font-bold text-ink">Nothing saved yet</h2>
              <p className="text-base text-body">Tap the heart on any product in the market to keep it here for next time.</p>
              <Link
                href="/shop"
                className="inline-flex min-h-11 items-center rounded-pill bg-action px-5 text-small font-semibold text-white hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
              >
                Browse the market
              </Link>
            </section>
          ) : (
            <ul aria-label="Saved products" className="flex flex-col gap-3">
              {visible.map((item) => {
                const { product } = item;
                const count = inCart(product.slug);
                const soldOut = product.stock_status === "OUT_OF_STOCK";
                const nameId = `saved-${product.slug}`;
                return (
                  <li
                    key={item.id}
                    aria-labelledby={nameId}
                    data-saved-slug={product.slug}
                    className="flex gap-4 rounded-card border border-border bg-white p-4"
                  >
                    <Link
                      href={`/shop/${product.category_slug}/${product.slug}`}
                      tabIndex={-1}
                      aria-hidden
                      className="relative h-16 w-16 shrink-0 overflow-hidden rounded-input bg-brand-bg sm:h-24 sm:w-24"
                    >
                      {product.primary_image ? (
                        <Image src={product.primary_image} alt="" fill sizes="96px" className="object-cover" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-label">
                          <ShoppingBasket className="h-7 w-7" aria-hidden />
                        </span>
                      )}
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 id={nameId} className="text-base font-semibold text-ink">
                          <Link href={`/shop/${product.category_slug}/${product.slug}`} className="hover:text-label hover:underline">
                            {product.name}
                          </Link>
                        </h2>
                        <StockBadge status={product.stock_status} available={product.available_stock} />
                      </div>
                      <p className="text-small text-body">
                        <strong className="font-semibold text-ink">{formatPrice(product.unit_price)}</strong>{" "}
                        <span>{product.unit}</span>
                        {count > 0 && <span className="text-label">, {count} in your cart</span>}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        {!soldOut && (
                          <Button
                            size="sm"
                            variant={count > 0 ? "secondary" : "primary"}
                            loading={adding === product.slug}
                            onClick={() => void addOne(item)}
                          >
                            {count > 0 ? "Add another" : "Add to cart"}
                          </Button>
                        )}
                        <button
                          type="button"
                          data-remove
                          aria-label={`Remove ${product.name} from saved`}
                          onClick={() => {
                            rememberFocus(product.slug);
                            setNotice(`${product.name} removed from saved.`);
                            void toggleSaved(product.slug);
                          }}
                          className="inline-flex min-h-11 items-center rounded-pill px-3 text-small font-semibold text-body transition-colors hover:bg-tone-danger-bg hover:text-tone-danger focus-visible:outline-2 focus-visible:outline-action"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}
