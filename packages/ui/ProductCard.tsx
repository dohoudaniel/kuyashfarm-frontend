/**
 * A product in a grid (DS-5).
 *
 * Photo (or a placeholder that says there is none), name linking to the
 * product page, stock, price per unit, and a slot for the add-to-cart
 * control. The name's link stretches over the whole card; the action sits
 * above it so it stays separately clickable.
 */

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Leaf } from "lucide-react";

import type { Product } from "@kuyash/api/types";

import { Price } from "./Price";
import { StockBadge } from "./StockBadge";
import { cx } from "./cx";

export type ProductCardProduct = Pick<
  Product,
  "name" | "slug" | "category_slug" | "unit" | "unit_price" | "primary_image" | "stock_status" | "available_stock"
>;

export interface ProductCardProps {
  product: ProductCardProduct;
  /** Defaults to `/shop/<category>/<product>`. */
  href?: string;
  /** An earlier price to show struck through. */
  was?: string;
  /** The add-to-cart control. */
  action?: ReactNode;
  headingLevel?: "h2" | "h3" | "h4";
  /**
   * Price on its own line and the action full width beneath it, for a narrow
   * card (two to a row on a phone), where the two side by side do not fit.
   */
  stacked?: boolean;
  className?: string;
}

export function ProductCard({
  product,
  href,
  was,
  action,
  headingLevel: Heading = "h3",
  stacked = false,
  className,
}: ProductCardProps) {
  const link = href ?? `/shop/${product.category_slug}/${product.slug}`;

  return (
    <article
      className={cx(
        "group relative flex flex-col overflow-hidden rounded-card border border-border bg-white transition-shadow duration-200 hover:shadow-card-hover",
        className,
      )}
    >
      <div className="relative aspect-square bg-tone-neutral-bg">
        {product.primary_image ? (
          <Image
            src={product.primary_image}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div
            role="img"
            aria-label={`No photo of ${product.name}`}
            className="flex h-full flex-col items-center justify-center gap-2 text-small text-tone-neutral"
          >
            <Leaf className="h-6 w-6" aria-hidden />
            <span aria-hidden>No photograph yet</span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <Heading className="text-base font-semibold text-ink">
          <Link href={link} className="after:absolute after:inset-0">
            {product.name}
          </Link>
        </Heading>
        <div>
          <StockBadge status={product.stock_status} available={product.available_stock} />
        </div>
        {/*
          One row, never wrapped (P8-A-3): a long unit ("per bunch") wraps
          inside the price, under the amount, so every card in a row keeps its
          price beside the action instead of some stacking above it.
        */}
        {stacked ? (
          <div className="mt-auto flex flex-col gap-3 pt-1">
            <Price amount={product.unit_price} was={was} unit={product.unit} className="min-w-0" />
            {action && <div className="relative z-10 *:w-full">{action}</div>}
          </div>
        ) : (
          <div className="mt-auto flex items-end justify-between gap-3 pt-2">
            <Price amount={product.unit_price} was={was} unit={product.unit} className="min-w-0" />
            {action && <div className="relative z-10 shrink-0">{action}</div>}
          </div>
        )}
      </div>
    </article>
  );
}
