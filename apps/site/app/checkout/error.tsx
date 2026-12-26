"use client";

import { useEffect } from "react";
import { RotateCcw, ShoppingCart } from "lucide-react";

import { Button } from "@kuyash/ui";

import { reportCrash } from "@/lib/observability/browser";

export default function CheckoutError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportCrash(error);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-cream px-4 pt-20">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-pill bg-brand-bg">
          <ShoppingCart className="h-7 w-7 text-label" aria-hidden />
        </div>
        <h1 className="mb-3 font-serif text-h3 font-bold text-ink">Checkout error</h1>
        <p className="mb-8 text-base text-body">
          Something went wrong during checkout. Your cart is safe — please try again.
        </p>
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Button onClick={reset}>
            <RotateCcw className="h-4 w-4" aria-hidden />
            Try again
          </Button>
          <Button href="/shop" variant="secondary">
            Continue shopping
          </Button>
        </div>
      </div>
    </main>
  );
}
