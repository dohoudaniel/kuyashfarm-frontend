"use client";

/**
 * Related items on a product page (SH-6): up to four from the same category,
 * in stock first. For a sold-out product only items in stock are suggested,
 * under "Similar items in stock", beside its "Notify me when it's back".
 *
 * The page fetches the category's products on the server and picks them with
 * `pickRelated` (`related.ts`); this renders them.
 */

import { AddToCartButton } from "@kuyash/site-kit/shop/AddToCartButton";
import { NotifyMeButton } from "@/components/shop/NotifyMeButton";
import { ProductCard } from "@kuyash/ui";
import type { Product } from "@kuyash/api/types";

interface Props {
  /** Already picked by `pickRelated`. */
  products: Product[];
  categoryName: string;
  soldOut: boolean;
}

export function RelatedProductsList({ products, categoryName, soldOut }: Props) {
  if (products.length === 0) return null;

  return (
    <section aria-labelledby="related-heading" className="mt-section-sm border-t border-border pt-section-sm">
      <h2 id="related-heading" className="mb-6 font-serif text-h3 font-bold text-ink">
        {soldOut ? "Similar items in stock" : `More from ${categoryName.toLowerCase()}`}
      </h2>
      <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {products.map((product) => (
          <li key={product.id}>
            <ProductCard
              product={product}
              className="h-full"
              action={
                product.available_stock > 0 ? (
                  <AddToCartButton slug={product.slug} name={product.name} />
                ) : (
                  <NotifyMeButton slug={product.slug} name={product.name} />
                )
              }
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
