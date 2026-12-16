"use client";

/**
 * Product detail, interactive parts (SH-6).
 *
 * The bulk-pricing ladder shown here is the caller's own — the server only
 * returns tiers they are entitled to, so a retail shopper sees none and a
 * verified distributor sees theirs. The quantity selector asks the server what
 * that quantity would cost rather than multiplying locally.
 *
 * Adding to the cart shows the button's state, the header's cart badge bumps
 * (it reads the cart store), and an "Added to cart" toast offers "View cart",
 * which opens the cart drawer. A sold-out item says so, its add button is
 * disabled, and it offers the existing restock alert instead.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { Check, Leaf, ShoppingCart } from "lucide-react";

import { NotifyMeButton } from "@/components/shop/NotifyMeButton";
import { SaveButton } from "@/components/shop/SaveButton";
import { StickyAddBar } from "@/components/shop/StickyAddBar";
import { Button, Field, Input, PILL_CLASSES, Price, StockBadge, TONE_CLASSES, cx, showToast } from "@kuyash/ui";
import { remember } from "@/lib/recently-viewed";
import { getProduct, quoteProduct } from "@kuyash/api/catalogue";
import { useAuth } from "@kuyash/auth/AuthContext";
import { useCartDrawer } from "@/lib/store/useCartDrawer";
import { useCartStore } from "@kuyash/site-kit/store/useCartStore";
import type { PriceQuote, ProductDetail } from "@kuyash/api/types";
import { formatPrice } from "@kuyash/ui/utils";

interface Props {
  initialProduct: ProductDetail;
  categorySlug: string;
  /** The delivery block, rendered on the server (`DeliveryInfoBlock`). */
  delivery?: ReactNode;
}

/** The buyer facts (SH-1), in the order they are listed. Only filled ones show. */
const FACTS = [
  ["origin", "Origin"],
  ["size", "Size"],
  ["freshness", "Freshness"],
  ["storage", "Storage"],
] as const;

function Gallery({ product }: { product: ProductDetail }) {
  const images =
    product.images.length > 0
      ? product.images.map((image) => ({ src: image.image, alt: image.alt_text || product.name }))
      : product.primary_image
        ? [{ src: product.primary_image, alt: product.name }]
        : [];
  const [index, setIndex] = useState(0);
  const current = images[index] ?? images[0];

  return (
    <div>
      <div className="relative aspect-square overflow-hidden rounded-card bg-tone-neutral-bg">
        {current ? (
          <Image src={current.src} alt={current.alt} fill sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" priority />
        ) : (
          <div
            role="img"
            aria-label={`No photo of ${product.name}`}
            className="flex h-full flex-col items-center justify-center gap-2 text-small text-tone-neutral"
          >
            <Leaf className="h-8 w-8" aria-hidden />
            <span aria-hidden>No photograph yet</span>
          </div>
        )}
      </div>
      {images.length > 1 && (
        <ul className="mt-3 flex flex-wrap gap-3" aria-label="Photos">
          {images.map((image, i) => (
            <li key={image.src}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-pressed={i === index}
                aria-label={`Show photo ${i + 1} of ${images.length}`}
                className={cx(
                  "relative block h-16 w-16 overflow-hidden rounded-input border-2 transition-colors",
                  i === index ? "border-action" : "border-transparent hover:border-control",
                )}
              >
                <Image src={image.src} alt="" fill sizes="64px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ProductDetailClient({ initialProduct, categorySlug, delivery }: Props) {
  const [product, setProduct] = useState(initialProduct);
  const [quantity, setQuantity] = useState(1);
  const [quote, setQuote] = useState<PriceQuote | null>(null);
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(false);

  const { getsBulkPricing } = useAuth();
  const addToCart = useCartStore((state) => state.add);
  const cartError = useCartStore((state) => state.error);
  const openCart = useCartDrawer((state) => state.open);
  // Watched by the sticky bar: it appears exactly when this leaves the screen.
  const addButtonRef = useRef<HTMLDivElement>(null);

  /**
   * Record the view for the "pick up where you left off" strip.
   *
   * Keyed on the slug rather than the whole product, so a re-fetch that
   * returns the same item with a different price ladder does not rewrite the
   * entry. Nothing here leaves the browser.
   */
  useEffect(() => {
    remember({
      slug: product.slug,
      name: product.name,
      image: product.primary_image ?? null,
      category: categorySlug,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the slug is the identity
  }, [product.slug, categorySlug]);

  // Re-fetch once we know who is asking, so an entitled customer sees their
  // own price ladder rather than the retail one rendered on the server.
  useEffect(() => {
    if (!getsBulkPricing) return;
    let cancelled = false;
    getProduct(product.slug)
      .then((fresh) => !cancelled && setProduct(fresh))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [getsBulkPricing, product.slug]);

  // What would this quantity cost? Asked, never calculated.
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      quoteProduct(product.slug, quantity)
        .then((result) => !cancelled && setQuote(result))
        .catch(() => !cancelled && setQuote(null));
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [product.slug, quantity]);

  const soldOut = product.available_stock <= 0 || product.stock_status === "OUT_OF_STOCK";
  const facts = FACTS.filter(([key]) => product[key]?.trim());

  async function handleAdd() {
    if (soldOut) return;
    setBusy(true);
    const ok = await addToCart(product.slug, quantity);
    setBusy(false);
    if (ok) {
      setAdded(true);
      setTimeout(() => setAdded(false), 2500);
      showToast({
        tone: "success",
        title: "Added to cart",
        message: `${quantity} × ${product.name}`,
        action: { label: "View cart", onClick: openCart },
      });
    }
  }

  return (
    <div>
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
        <Gallery product={product} />

        <div>
          <div className="flex items-start justify-between gap-4">
            <h1 className="font-serif text-h2 font-bold text-ink md:text-h1">{product.name}</h1>
            <SaveButton slug={product.slug} productName={product.name} className="shrink-0 border border-border" />
          </div>
          <p className="mt-1 text-small text-body">
            SKU <span className="font-code">{product.sku}</span>
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Price amount={product.unit_price} unit={product.unit} size="lg" />
            {soldOut ? (
              <span className={cx(PILL_CLASSES, TONE_CLASSES.danger)}>Sold out</span>
            ) : (
              <StockBadge status={product.stock_status} available={product.available_stock} />
            )}
          </div>

          {product.description && <p className="mt-5 text-lead text-body">{product.description}</p>}

          {product.bulk_tiers.length > 0 && (
            <div className="mt-6 rounded-card border border-brand-border bg-brand-bg p-4">
              <p className="text-small font-semibold text-ink">Your bulk pricing</p>
              <ul className="mt-2 space-y-1 text-small text-ink">
                {product.bulk_tiers.map((tier) => (
                  <li key={tier.min_quantity}>
                    {/* "10 or more: ₦X per bunch". The unit is already worded
                        ("per bunch"), so it follows the price; "10+ per
                        bunch" read as a unit of its own (P8-D-4). */}
                    {tier.min_quantity} or more: <strong>{formatPrice(tier.price_per_unit)}</strong>{" "}
                    {product.unit}{" "}
                    <span className="text-label">(save {formatPrice(tier.saving_per_unit)} each)</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-end gap-4">
            {!soldOut && (
              <Field label="Quantity" className="w-28">
                <Input
                  type="number"
                  min={1}
                  max={product.available_stock}
                  value={quantity}
                  onChange={(event) =>
                    setQuantity(Math.max(1, Math.min(product.available_stock, Number(event.target.value) || 1)))
                  }
                />
              </Field>
            )}
            <div ref={addButtonRef}>
              <Button onClick={handleAdd} loading={busy} disabled={soldOut} size="lg">
                {!busy && (added ? <Check className="h-4 w-4" aria-hidden /> : <ShoppingCart className="h-4 w-4" aria-hidden />)}
                {added ? "Added to cart" : "Add to cart"}
              </Button>
            </div>
          </div>

          {soldOut && (
            <div className="mt-4 rounded-card border border-border bg-white p-4">
              <p className="text-small text-body">
                This item is sold out for now. We can email you when it is back in stock.
              </p>
              <div className="mt-3">
                <NotifyMeButton slug={product.slug} name={product.name} label="Notify me when it's back" size="md" />
              </div>
            </div>
          )}

          {quote && quantity > 1 && !soldOut && (
            <p className="mt-4 text-small text-ink">
              {quantity} × {formatPrice(quote.unit_price)} = <strong>{formatPrice(quote.line_total)}</strong>
              {Number(quote.saving) > 0 && (
                <span className="ml-2 font-medium text-label">You save {formatPrice(quote.saving)}</span>
              )}
            </p>
          )}

          {cartError && (
            <p role="alert" className="mt-4 text-small text-error">
              {cartError}
            </p>
          )}

          {delivery && <div className="mt-8">{delivery}</div>}

          {facts.length > 0 && (
            <section aria-labelledby="facts-heading" className="mt-8">
              <h2 id="facts-heading" className="text-base font-semibold text-ink">
                About this product
              </h2>
              <ul aria-labelledby="facts-heading" className="mt-3 divide-y divide-border border-y border-border">
                {facts.map(([key, label]) => (
                  <li key={key} className="grid grid-cols-3 gap-4 py-3 text-small">
                    <span className="font-medium text-ink">{label}</span>
                    <span className="col-span-2 text-body">{product[key]}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {product.long_description && (
            <div className="mt-8">
              <h2 className="text-base font-semibold text-ink">Description</h2>
              <p className="mt-3 whitespace-pre-line text-base text-body">{product.long_description}</p>
            </div>
          )}
        </div>
      </div>

      {/* Phones only, and only once the real button has scrolled away. */}
      <StickyAddBar
        watchRef={addButtonRef}
        price={quote?.line_total ?? product.unit_price}
        productName={product.name}
        onAdd={handleAdd}
        busy={busy}
        added={added}
        disabled={soldOut}
      />
    </div>
  );
}
