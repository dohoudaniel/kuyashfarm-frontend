"use client";

/**
 * A category's products, with search, sort and "In stock only" (SH-5).
 *
 * Renders server-provided products immediately, then re-fetches once we know
 * who is asking. A verified wholesaler sees their tier price; everyone else
 * keeps the retail figures that were already in the HTML. No price is computed
 * here: `unit_price` is whatever the server said it is.
 *
 * The controls are kept in the URL (`shop-query.ts`). The search box replaces
 * the history entry as you type; a sort or filter change adds one, so Back
 * undoes it. Coming back to the page from a product restores all three.
 */

import { Suspense, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { PackageOpen, Search, SearchX } from "lucide-react";

import { AddToCartButton } from "@kuyash/site-kit/shop/AddToCartButton";
import { NotifyMeButton } from "@/components/shop/NotifyMeButton";
import { SaveButton } from "@/components/shop/SaveButton";
import { EMPTY_QUERY, SORT_OPTIONS, applyQuery, isFiltered, readQuery, writeQuery, type ShopQuery } from "@/components/shop/shop-query";
import { EmptyState, Field, Input, ProductCard, Select } from "@kuyash/ui";
import { useAuth } from "@kuyash/auth/AuthContext";
import { listProducts } from "@kuyash/api/catalogue";
import { useWishlistStore } from "@/lib/store/useWishlistStore";
import { useCartStore } from "@kuyash/site-kit/store/useCartStore";
import type { Product } from "@kuyash/api/types";

interface Props {
  initialProducts: Product[];
  categorySlug: string;
  categoryName: string;
}

export function ProductGrid(props: Props) {
  // `useSearchParams` makes everything under it render in the browser, so
  // the fallback is the same grid unfiltered: the products stay in the HTML.
  return (
    <Suspense fallback={<GridState {...props} initialQuery={EMPTY_QUERY} />}>
      <GridFromUrl {...props} />
    </Suspense>
  );
}

function GridFromUrl(props: Props) {
  const params = useSearchParams();
  return <GridState {...props} initialQuery={readQuery(new URLSearchParams(params.toString()))} />;
}

function GridState({ initialProducts, categorySlug, categoryName, initialQuery }: Props & { initialQuery: ShopQuery }) {
  const [products, setProducts] = useState(initialProducts);
  const [query, setQuery] = useState(initialQuery);
  const pathname = usePathname();

  const { getsBulkPricing, isAuthenticated } = useAuth();
  const loadWishlist = useWishlistStore((state) => state.load);
  const cartError = useCartStore((state) => state.error);

  // Once per session — the store's own `loaded` guard stops several mounted
  // grids each firing the same request. Only for someone signed in: a guest
  // has nothing saved, and asking anyway logged a 401 on every grid and spent
  // a request from the guest's rate limit (P8-A-2). Signing in re-runs this.
  useEffect(() => {
    if (!isAuthenticated) return;
    void loadWishlist();
  }, [isAuthenticated, loadWishlist]);

  // Back and Forward between this page's own entries (a sort, a filter).
  useEffect(() => {
    const onPop = () => setQuery(readQuery(new URLSearchParams(window.location.search)));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Server-rendered prices are retail. Once we know the visitor is entitled to
  // bulk pricing, ask again — the server recomputes for them.
  useEffect(() => {
    if (!getsBulkPricing) return;
    let cancelled = false;
    listProducts({ category: categorySlug, page_size: 60 })
      .then((page) => {
        if (!cancelled) setProducts(page.results);
      })
      .catch(() => {
        /* keep the server-rendered prices */
      });
    return () => {
      cancelled = true;
    };
  }, [getsBulkPricing, categorySlug]);

  /** Show `next` and put it in the URL: a new entry, or in place while typing. */
  function update(next: ShopQuery, mode: "push" | "replace") {
    setQuery(next);
    const url = `${pathname}${writeQuery(next, new URLSearchParams(window.location.search))}`;
    if (mode === "push") window.history.pushState(null, "", url);
    else window.history.replaceState(null, "", url);
  }

  const visible = applyQuery(products, query);

  return (
    <div>
      <div className="flex flex-col gap-4 rounded-card border border-border bg-white p-4 md:flex-row md:items-end">
        <Field label={`Search ${categoryName.toLowerCase()}`} className="md:flex-1">
          <Input
            type="search"
            icon={Search}
            value={query.q}
            onChange={(event) => update({ ...query, q: event.target.value }, "replace")}
            placeholder="Search by name"
          />
        </Field>
        <Field label="Sort by" className="md:w-60">
          <Select
            value={query.sort}
            onChange={(event) => update({ ...query, sort: event.target.value as ShopQuery["sort"] }, "push")}
            options={SORT_OPTIONS}
          />
        </Field>
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 text-small font-medium text-ink">
          <input
            type="checkbox"
            checked={query.inStock}
            onChange={(event) => update({ ...query, inStock: event.target.checked }, "push")}
            className="h-5 w-5 cursor-pointer accent-action"
          />
          In stock only
        </label>
      </div>

      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p aria-live="polite" className="text-small text-body">
          {products.length > 0 &&
            (isFiltered(query)
              ? `Showing ${visible.length} of ${products.length} ${products.length === 1 ? "product" : "products"}`
              : `${products.length} ${products.length === 1 ? "product" : "products"}`)}
        </p>
        {getsBulkPricing && (
          <p className="text-small font-medium text-label">Your wholesale pricing is applied below.</p>
        )}
      </div>

      {cartError && (
        <p role="alert" className="mt-4 rounded-card border border-border bg-tone-warning-bg p-4 text-small text-tone-warning">
          {cartError}
        </p>
      )}

      <div className="mt-6">
        {products.length === 0 ? (
          <EmptyState
            icon={PackageOpen}
            title="Nothing in this category yet."
            description="New harvests are added as they come in. Have a look at what else is in the shop."
            action={{ label: "Browse other categories", href: "/categories" }}
          />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No products match your search."
            description="Try another word, or show everything in this category."
            action={{ label: "Clear search and filters", onClick: () => update(EMPTY_QUERY, "push") }}
          />
        ) : (
          <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visible.map((product) => (
              <li key={product.id} className="relative">
                <ProductCard
                  product={product}
                  href={`/shop/${categorySlug}/${product.slug}`}
                  headingLevel="h2"
                  className="h-full"
                  action={
                    product.available_stock > 0 ? (
                      <AddToCartButton slug={product.slug} name={product.name} />
                    ) : (
                      <NotifyMeButton slug={product.slug} name={product.name} />
                    )
                  }
                />
                {/* Over the photo, above the card's stretched link. */}
                <SaveButton slug={product.slug} productName={product.name} className="absolute right-3 top-3 z-20" />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
