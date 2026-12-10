"use client";

/**
 * "Add to cart" for one product, as used on a ProductCard.
 *
 * Shows its state: a spinner while the request is in flight, then "Added" for
 * two seconds. Its accessible name is "Add <product> to cart" (step 7,
 * VR-6): with only the visible word, a screen reader's list of buttons was
 * eight identical "Add" entries. The visible word still starts the name, so
 * voice control ("click Add") works too.
 * The width is held steady across the states so the card does
 * not reflow under the thumb, which is how a second, accidental tap happens.
 */

import { useState } from "react";
import { Check, ShoppingCart } from "lucide-react";

import { Button } from "@/components/ui";
import { useCartStore } from "@/lib/store/useCartStore";

export function AddToCartButton({ slug, name }: { slug: string; name: string }) {
  const add = useCartStore((state) => state.add);
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(false);

  async function handleAdd() {
    setBusy(true);
    const ok = await add(slug, 1);
    setBusy(false);
    if (ok) {
      setAdded(true);
      setTimeout(() => setAdded(false), 2000);
    }
  }

  return (
    <Button
      size="sm"
      onClick={handleAdd}
      loading={busy}
      aria-label={added ? `Added ${name} to cart` : `Add ${name} to cart`}
      className="min-w-24"
    >
      {!busy && (added ? <Check className="h-4 w-4" aria-hidden /> : <ShoppingCart className="h-4 w-4" aria-hidden />)}
      {added ? "Added" : "Add"}
    </Button>
  );
}
