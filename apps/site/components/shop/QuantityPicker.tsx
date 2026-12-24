"use client";

/**
 * How many to buy, on the product page.
 *
 * The box keeps what is typed as it is typed. It was corrected on every key,
 * so it could not be cleared, and somebody who wanted 5 bought 15 (A4 UX-3).
 * It is put right on leaving the box; `quantityFrom` is what counts meanwhile.
 */

import { Minus, Plus } from "lucide-react";

import { Field, Input } from "@kuyash/ui";

/** The quantity buttons, here and in the cart: 44 px targets on the control border. */
export const STEPPER =
  "flex min-h-11 min-w-11 items-center justify-center rounded-pill border border-control text-ink hover:bg-tone-neutral-bg disabled:opacity-50";

/** The quantity a typed text stands for: a whole number from 1 to what is in stock. */
export function quantityFrom(text: string, stock: number): number {
  return Math.max(1, Math.min(stock, Math.floor(Number(text)) || 1));
}

interface Props {
  text: string;
  onChange: (text: string) => void;
  stock: number;
}

export function QuantityPicker({ text, onChange, stock }: Props) {
  const quantity = quantityFrom(text, stock);
  return (
    <Field label="Quantity" hint={Number(text) > stock ? `We have ${stock} in stock.` : undefined}>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Decrease quantity"
          disabled={quantity <= 1}
          onClick={() => onChange(String(quantity - 1))}
          className={STEPPER}
        >
          <Minus className="h-4 w-4" aria-hidden />
        </button>
        <div className="w-20">
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={stock}
            value={text}
            onChange={(event) => onChange(event.target.value)}
            onFocus={(event) => event.target.select()}
            onBlur={() => onChange(String(quantity))}
            className="text-center"
          />
        </div>
        <button
          type="button"
          aria-label="Increase quantity"
          disabled={quantity >= stock}
          onClick={() => onChange(String(quantity + 1))}
          className={STEPPER}
        >
          <Plus className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </Field>
  );
}
