/**
 * From our farm (spec 22, HS-4): DESIGN's heading over real products.
 *
 * DESIGN hardcoded four products, their prices and badges such as "Best
 * Seller", all linking to the catalogue. These are up to four products in
 * stock from the API, each with its own page and an add button, and no badge
 * the API does not give.
 */

import { PackageOpen } from "lucide-react";

import { AddToCartButton } from "@kuyash/site-kit/shop/AddToCartButton";
import { Button, EmptyState, ProductCard, SectionHeader } from "@kuyash/ui";
import type { Product } from "@kuyash/api/types";

import { Reveal } from "./Reveal";

/** How many products the section shows at most. */
export const FARM_PRODUCT_COUNT = 4;

export function FromOurFarm({ products }: { products: Product[] }) {
  const inStock = products.filter((product) => product.available_stock > 0).slice(0, FARM_PRODUCT_COUNT);

  return (
    <section aria-labelledby="farm-heading" className="bg-white py-section">
      <div className="content-container">
        <Reveal>
          <SectionHeader
            id="farm-heading"
            eyebrow="From our farm"
            title="Fresh from the farm. Delivered to your door."
            lead="Everything we sell comes directly from our land: no middlemen, no compromise on quality."
            action={
              inStock.length > 0 ? (
                <Button href="/market" variant="secondary">
                  Shop all products
                </Button>
              ) : undefined
            }
          />
        </Reveal>

        <div className="mt-10">
          {inStock.length === 0 ? (
            <EmptyState
              icon={PackageOpen}
              title="Nothing is in stock right now."
              description="New harvests are added as they come in."
              action={{ label: "Visit the market", href: "/market" }}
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
