import { Leaf } from "lucide-react";

import { Button } from "@/components/ui";
import { NotFoundSignal } from "@/components/layout/NotFoundSignal";

/**
 * The 404 page (HN-9): one `main`, one `h1`, the solid header with nothing
 * marked current (`NotFoundSignal`, D-28), and a way on to the shop and home.
 *
 * "Page not found" must stay in the text: the e2e link checks look for it to
 * tell a 404 from a real page.
 */
export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-cream px-4 pb-16 pt-28">
      {/* The header marks no section on a 404 and stays solid (D-28). */}
      <NotFoundSignal />
      <div className="max-w-lg text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-brand/10">
          <Leaf aria-hidden className="h-7 w-7 text-brand" />
        </div>
        <p className="mb-2 eyebrow text-label">404: page not found</p>
        <h1 className="mb-4 font-serif text-h2 font-bold text-ink md:text-h1">We couldn&apos;t find that page</h1>
        <p className="mb-10 font-sans text-base text-body">
          The address may be mistyped, or the page has moved. The shop and the home page are a good place to
          start again.
        </p>
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Button href="/categories">Go to the shop</Button>
          <Button href="/" variant="secondary">
            Back to home
          </Button>
        </div>
      </div>
    </main>
  );
}
