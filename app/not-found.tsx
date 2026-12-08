import Link from "next/link";
import { ArrowRight, Leaf } from "lucide-react";

import { Button } from "@/components/ui";
import { NotFoundHint } from "@/components/layout/NotFoundHint";
import { NotFoundSignal } from "@/components/layout/NotFoundSignal";

/** Other places to look (SP-10), the header's sections in its order. */
const WAYS_ON = [
  { href: "/#services", label: "What we grow" },
  { href: "/projects", label: "What we are building" },
  { href: "/academy", label: "Academy" },
  { href: "/contact", label: "Contact us" },
] as const;

/**
 * The 404 page (HN-9): one `main`, one `h1`, the solid header with nothing
 * marked current (`NotFoundSignal`, D-28), and a way on to the shop and home.
 * Below them, the other sections to try, and a hint naming the right list when
 * the address was under `/services/` or `/projects/` (SP-10).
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
        <p className="font-sans text-base text-body">
          The address may be mistyped, or the page has moved. The shop and the home page are a good place to
          start again.
        </p>
        <NotFoundHint />
        <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Button href="/categories">Go to the shop</Button>
          <Button href="/" variant="secondary">
            Back to home
          </Button>
        </div>
        <nav aria-label="Other places to look" className="mt-12 border-t border-control/40 pt-8">
          <p className="mb-4 eyebrow text-label">Or try</p>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {WAYS_ON.map(({ href, label }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="group flex min-h-11 items-center justify-between gap-3 rounded-input bg-white px-4 py-2 text-left font-sans text-base font-semibold text-ink transition-colors hover:bg-mist"
                >
                  {label}
                  <ArrowRight aria-hidden className="h-4 w-4 text-label transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </main>
  );
}
