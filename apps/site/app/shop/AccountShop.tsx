"use client";

/**
 * The shop's products, `/shop`: one page for everybody, inside the customer
 * area for somebody signed in (A4 UX-14; first built 16 December 2026 as the
 * market inside the account).
 *
 * One grid of the whole catalogue, narrowed by a category chip and a search,
 * both asked of the API (`?category=`, `?search=`) and both kept in the URL so
 * Back and a shared link keep them. Prices are what the API says this caller
 * pays; nothing here computes one. Beside the grid on a wide screen, the cart;
 * on a phone, a bar above the tabs.
 *
 * Signed out it still works, under the public header: the categories and
 * product pages are public, and so is this.
 */

import { useContext, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Loader2, PackageOpen, Search, SearchX } from "lucide-react";

import { Button, EmptyState, Input, ProductCard, cx } from "@kuyash/ui";
import { formatPrice } from "@kuyash/ui/utils";
import { listCategories, listProducts } from "@kuyash/api/catalogue";
import type { Category, Paginated, Product } from "@kuyash/api/types";
import { useAuth } from "@kuyash/auth/AuthContext";
import { AddToCartButton } from "@kuyash/site-kit/shop/AddToCartButton";
import { SitePhoto } from "@kuyash/site-kit/site-photos/SitePhoto";
import { placeFor } from "@kuyash/site-kit/site-photos/registry";
import { useCartStore } from "@kuyash/site-kit/store/useCartStore";

import { InShell } from "@/components/account/AccountContext";
import { NotifyMeButton } from "@/components/shop/NotifyMeButton";
import { SaveButton } from "@/components/shop/SaveButton";
import { useWishlistStore } from "@/lib/store/useWishlistStore";

import { PAGE_SIZE, type FirstPage } from "./first-page";

/** How long typing must pause before the API is asked. */
const SEARCH_PAUSE_MS = 300;

interface ShopQuery {
  category: string;
  search: string;
}

function readQuery(params: URLSearchParams): ShopQuery {
  return { category: params.get("category") ?? "", search: params.get("search") ?? "" };
}

function writeQuery(pathname: string, query: ShopQuery, mode: "push" | "replace") {
  const params = new URLSearchParams();
  if (query.category) params.set("category", query.category);
  if (query.search) params.set("search", query.search);
  const text = params.toString();
  const url = `${pathname}${text ? `?${text}` : ""}`;
  if (mode === "push") window.history.pushState(null, "", url);
  else window.history.replaceState(null, "", url);
}

interface Listing {
  products: Product[];
  count: number;
  page: number;
  more: boolean;
}

function firstListing(page: Paginated<Product>): Listing {
  return { products: page.results, count: page.count, page: 1, more: Boolean(page.next) };
}

const keyOf = (query: ShopQuery) => new URLSearchParams({ ...query }).toString();

/** `initial` is what the server already fetched for this address, if anything. */
export function AccountShop({ initial = null }: { initial?: FirstPage | null }) {
  const params = useSearchParams();
  const pathname = usePathname() || "/shop";
  const inShell = useContext(InShell);
  const { isAuthenticated, getsBulkPricing } = useAuth();
  const loadWishlist = useWishlistStore((state) => state.load);

  const [query, setQuery] = useState<ShopQuery>(() => readQuery(new URLSearchParams(params.toString())));
  const [text, setText] = useState(query.search);
  const [categories, setCategories] = useState<Category[]>(initial?.categories ?? []);
  const given = initial && !query.search && initial.category === query.category ? initial : null;
  /** Undefined while the first page loads; null when it failed. */
  const [listing, setListing] = useState<Listing | null | undefined>(() => given ? firstListing(given.page) : undefined);
  /** The question the grid on screen answers, and whether at public prices. */
  const onScreen = useRef<{ key: string; fromServer: boolean } | null>(
    given ? { key: keyOf(query), fromServer: true } : null,
  );
  /** Goes up with each new question, so a late "Show more" for the last one is dropped (A4 FE-21). */
  const asked = useRef(0);
  const [attempt, setAttempt] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);

  useEffect(() => {
    if (isAuthenticated) void loadWishlist();
  }, [isAuthenticated, loadWishlist]);

  const haveCategories = initial !== null;
  useEffect(() => {
    if (haveCategories) return;
    listCategories().then(setCategories, () => setCategories([]));
  }, [haveCategories]);

  // Back and Forward between this page's own entries.
  useEffect(() => {
    const onPop = () => {
      const next = readQuery(new URLSearchParams(window.location.search));
      setQuery(next);
      setText(next.search);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // The search box asks once typing pauses, not once per letter.
  useEffect(() => {
    const wanted = text.trim();
    if (wanted === query.search) return;
    const timer = setTimeout(() => {
      const next = { ...query, search: wanted };
      setQuery(next);
      writeQuery(pathname, next, "replace");
    }, SEARCH_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text, query, pathname]);

  // The first page, whenever the question changes. Asked again on sign-in or
  // a change of pricing, because the prices are the caller's own.
  useEffect(() => {
    const key = keyOf({ category: query.category, search: query.search });
    // The server's products are right for everyone who pays retail prices.
    if (onScreen.current?.key === key && onScreen.current.fromServer && !getsBulkPricing) return;
    let cancelled = false;
    asked.current += 1;
    setLoadingMore(false);
    // The same question for a new caller: the grid stays while prices change.
    if (onScreen.current?.key === key) {
      onScreen.current.fromServer = false;
    } else {
      onScreen.current = null;
      setListing(undefined);
    }
    setMoreFailed(false);
    listProducts({
      category: query.category || undefined,
      search: query.search || undefined,
      page: 1,
      page_size: PAGE_SIZE,
    }).then(
      (page) => {
        if (cancelled) return;
        onScreen.current = { key, fromServer: false };
        setListing(firstListing(page));
      },
      () => {
        if (cancelled) return;
        onScreen.current = null;
        setListing(null);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [query.category, query.search, attempt, isAuthenticated, getsBulkPricing]);

  async function showMore() {
    if (!listing) return;
    const mine = asked.current;
    setLoadingMore(true);
    setMoreFailed(false);
    try {
      const page = await listProducts({
        category: query.category || undefined,
        search: query.search || undefined,
        page: listing.page + 1,
        page_size: PAGE_SIZE,
      });
      if (mine !== asked.current) return;
      setListing({
        products: [...listing.products, ...page.results],
        count: page.count,
        page: listing.page + 1,
        more: Boolean(page.next),
      });
    } catch {
      if (mine === asked.current) setMoreFailed(true);
    } finally {
      if (mine === asked.current) setLoadingMore(false);
    }
  }

  function pickCategory(slug: string) {
    const next = { ...query, category: slug };
    setQuery(next);
    writeQuery(pathname, next, "push");
  }

  function clearAll() {
    const next = { category: "", search: "" };
    setText("");
    setQuery(next);
    writeQuery(pathname, next, "push");
  }

  const filtered = query.category !== "" || query.search !== "";
  const chips: Pick<Category, "slug" | "name" | "image">[] = [{ slug: "", name: "All", image: null }, ...categories];

  return (
    <div className={cx(!inShell && "min-h-screen bg-canvas pt-28")}>
      <div
        className={cx(
          "flex flex-col gap-6 pt-6 pb-24 lg:flex-row lg:items-start lg:pt-8 lg:pb-12",
          // Under the public header it keeps the site's width; the account
          // shell has a width of its own.
          inShell ? "px-4 sm:px-6 lg:px-8" : "content-container",
        )}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <div>
            <h1 className="font-serif text-h2 font-bold text-ink">Shop</h1>
            <p className="mt-2 max-w-prose text-base text-body">
              Fresh from the farm in Uke Karu.{" "}
              {getsBulkPricing
                ? "Your wholesale prices are shown."
                : "Retail prices. Wholesale prices show once a wholesale application is approved."}
            </p>
          </div>

          <div className="max-w-xl">
            <Input
              type="search"
              icon={Search}
              aria-label="Search the shop"
              placeholder="Search rice, peppers, eggs"
              value={text}
              onChange={(event) => setText(event.target.value)}
              enterKeyHint="search"
            />
          </div>

          <div
            role="group"
            aria-label="Category"
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
          >
            {chips.map((chip) => {
              const pressed = chip.slug === query.category;
              return (
                <button
                  key={chip.slug || "all"}
                  type="button"
                  aria-pressed={pressed}
                  onClick={() => pickCategory(chip.slug)}
                  className={cx(
                    "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-pill border px-4 text-small font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action",
                    pressed
                      ? "border-action bg-action text-white"
                      : "border-brand-border bg-white text-ink hover:bg-brand-bg",
                  )}
                >
                  <CategoryPhoto category={chip} />
                  {chip.name}
                </button>
              );
            })}
          </div>

          <p aria-live="polite" className="text-small text-body">
            {listing && listing.count > 0 && `${listing.count} ${listing.count === 1 ? "product" : "products"}`}
          </p>

          {listing === undefined ? (
            <div className="flex min-h-48 items-center justify-center gap-2 text-small text-body">
              <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />
              Loading the shop
            </div>
          ) : listing === null ? (
            <div role="alert" className="rounded-card border border-border bg-white p-6">
              <p className="text-base font-semibold text-ink">We could not load the shop.</p>
              <p className="mt-1 text-small text-body">Check your connection and try again.</p>
              <Button variant="secondary" size="sm" className="mt-4" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </Button>
            </div>
          ) : listing.products.length === 0 ? (
            filtered ? (
              <EmptyState
                icon={SearchX}
                title={query.search ? `Nothing matches “${query.search}”.` : "Nothing in this category right now."}
                description="Try another word or another category."
                action={{ label: "Show everything", onClick: clearAll }}
              />
            ) : (
              <EmptyState
                icon={PackageOpen}
                title="Nothing in the shop right now."
                description="New harvests are added as they come in."
              />
            )
          ) : (
            <>
              <ul className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
                {listing.products.map((product) => (
                  <li key={product.id} className="relative">
                    <ProductCard
                      product={product}
                      headingLevel="h2"
                      stacked
                      className="h-full"
                      action={
                        product.available_stock > 0 ? (
                          <AddToCartButton slug={product.slug} name={product.name} />
                        ) : (
                          <NotifyMeButton slug={product.slug} name={product.name} />
                        )
                      }
                    />
                    <SaveButton slug={product.slug} productName={product.name} className="absolute top-2 right-2 z-20" />
                  </li>
                ))}
              </ul>
              {listing.more && (
                <div className="flex flex-col items-center gap-2">
                  <Button variant="secondary" onClick={showMore} loading={loadingMore}>
                    Show more
                  </Button>
                  {moreFailed && (
                    <p role="alert" className="text-small text-tone-danger">
                      Could not load more. Try again.
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <CartPanel className="hidden lg:sticky lg:top-24 lg:flex lg:w-80 lg:shrink-0" />
      </div>
      <CartBar className={cx("lg:hidden", inShell ? "bottom-24" : "bottom-3")} />
    </div>
  );
}

/**
 * A category's photograph, small, beside its name: its own image, else the
 * built-in one staff can change under Photos (`categories.<slug>`, CMS-8).
 * Nothing when it has neither.
 */
function CategoryPhoto({ category }: { category: Pick<Category, "slug" | "image"> }) {
  const place = `categories.${category.slug}`;
  const picture = { fill: true, sizes: "28px", className: "object-cover" };
  if (!category.image && !placeFor(place)) return null;
  return (
    <span className="relative -ml-2 h-7 w-7 shrink-0 overflow-hidden rounded-full bg-mist">
      {placeFor(place) ? (
        <SitePhoto place={place} override={category.image} overrideAlt="" decorative {...picture} />
      ) : (
        <Image src={category.image!} alt="" {...picture} />
      )}
    </span>
  );
}

/** The cart beside the products on a wide screen. Totals are the server's. */
function CartPanel({ className }: { className?: string }) {
  const cart = useCartStore((state) => state.cart);
  const items = cart?.items ?? [];

  return (
    <aside
      aria-labelledby="shop-cart-heading"
      className={cx("flex-col gap-3.5 rounded-card border border-border bg-white p-6", className)}
    >
      <h2 id="shop-cart-heading" className="font-serif text-h4 font-bold text-ink">
        Your cart
      </h2>
      {items.length === 0 ? (
        <p className="text-small text-body">Your cart is empty.</p>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {items.map((item) => (
              <li key={item.id} className="flex justify-between gap-3 text-small text-ink">
                <span className="min-w-0">
                  {item.quantity} × {item.product_name}
                </span>
                <span className="shrink-0 font-semibold">{formatPrice(item.line_total)}</span>
              </li>
            ))}
          </ul>
          <div className="flex justify-between border-t border-border pt-3.5 text-base font-bold text-ink">
            <span>Subtotal</span>
            <span>{formatPrice(cart!.subtotal)}</span>
          </div>
          <p className="text-small text-body">Delivery is worked out at checkout from your address.</p>
          <Button href="/checkout" className="w-full">
            Check out
          </Button>
        </>
      )}
    </aside>
  );
}

/** On a phone: what is in the cart, in brief, above the tab bar. */
function CartBar({ className }: { className?: string }) {
  const cart = useCartStore((state) => state.cart);
  const count = cart?.item_count ?? 0;
  if (!cart || count === 0) return null;
  const counted = `${count} ${count === 1 ? "item" : "items"}`;
  const subtotal = formatPrice(cart.subtotal);

  return (
    <Link
      href="/checkout"
      aria-label={`${counted} in your cart, ${subtotal}, check out`}
      className={cx(
        "fixed right-3 left-3 z-30 flex min-h-14 items-center gap-3 rounded-pill bg-primary-dark py-1.5 pr-1.5 pl-5 text-white shadow-card-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action",
        className,
      )}
    >
      <span className="flex flex-1 flex-col">
        <span className="text-caption text-on-dark-body">{counted} in your cart</span>
        <span className="text-base font-bold">{subtotal}</span>
      </span>
      <span className="inline-flex min-h-11 items-center rounded-pill bg-wheat px-4 text-small font-bold text-primary-dark">
        Check out
      </span>
    </Link>
  );
}
