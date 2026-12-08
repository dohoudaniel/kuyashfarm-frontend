import { SectionHeader } from "@/components/ui";

/**
 * Matches the shape of the saved grid, so the fill-in does not move anything.
 * The heading is real, so the page has its h1 while it loads.
 */
export default function Loading() {
  return (
    <main className="min-h-screen bg-cream pb-section pt-28">
      <div className="mx-auto max-w-content px-4 sm:px-6 lg:px-8">
        <SectionHeader as="h1" eyebrow="Your account" title="Saved for later" className="mb-8" />
        <div role="status">
          <span className="sr-only">Loading your saved items</span>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse overflow-hidden rounded-card border border-border bg-white">
                <div className="aspect-square bg-tone-neutral-bg" />
                <div className="space-y-2 p-4">
                  <div className="h-4 w-3/4 rounded-input bg-tone-neutral-bg" />
                  <div className="h-3 w-1/2 rounded-pill bg-tone-neutral-bg" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
