/**
 * This week's produce (HN-7): what is in stock now, with an add button each.
 *
 * Products come from the API, fetched by the home page. Anything that sold out
 * since the list was cached is left out rather than shown with a disabled
 * button. "Delivered on …" appears only when staff have set delivery days.
 */

import { PackageOpen } from "lucide-react";

import { AddToCartButton } from "@kuyash/site-kit/shop/AddToCartButton";
import { Button, EmptyState, ProductCard, SectionHeader } from "@kuyash/ui";
import type { Product } from "@kuyash/api/types";

/** How many products the home page shows at most. */
export const PRODUCE_COUNT = 8;

export function ThisWeeksProduce({ products, deliveryDays }: { products: Product[]; deliveryDays: string }) {
  const inStock = products.filter((product) => product.available_stock > 0).slice(0, PRODUCE_COUNT);
  const days = deliveryDays.trim();

  return (
    <section aria-labelledby="produce-heading" className="bg-white py-section">
      <div className="content-container">
        <SectionHeader
          id="produce-heading"
          title="This week's produce"
          lead={days ? `Delivered on ${days}.` : undefined}
          action={
            inStock.length > 0 ? (
              <Button href="/categories" variant="secondary">
                See the whole shop
              </Button>
            ) : undefined
          }
        />

        <div className="mt-10">
          {inStock.length === 0 ? (
            <EmptyState
              icon={PackageOpen}
              title="Nothing is in stock right now."
              description="New harvests are added as they come in."
              action={{ label: "Browse the shop", href: "/categories" }}
            />
          ) : (
            <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {inStock.map((product) => (
                <li key={product.id}>
                  <ProductCard
                    product={product}
                    className="h-full"
                    action={<AddToCartButton slug={product.slug} name={product.name} />}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
