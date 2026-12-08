/**
 * Streamed while the route's data is being fetched.
 *
 * Keep this alongside the route when moving it — losing it turns a slow
 * request into a blank screen. Its shape follows the order history: heading,
 * status tabs, then order rows.
 */

export default function OrdersLoading() {
  return (
    <div className="min-h-screen bg-cream pb-section pt-28" role="status">
      <span className="sr-only">Loading your orders</span>
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8" aria-hidden>
        <div className="mb-8 space-y-3">
          <div className="h-3 w-24 animate-pulse rounded-pill bg-tone-neutral-bg" />
          <div className="h-10 w-64 animate-pulse rounded-input bg-tone-neutral-bg" />
        </div>
        <div className="mb-6 flex gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-11 w-24 animate-pulse rounded-pill bg-tone-neutral-bg" />
          ))}
        </div>
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between rounded-card border border-border bg-white p-6">
              <div className="space-y-2">
                <div className="h-4 w-36 animate-pulse rounded-input bg-tone-neutral-bg" />
                <div className="h-3 w-48 animate-pulse rounded-pill bg-tone-neutral-bg" />
              </div>
              <div className="h-6 w-28 animate-pulse rounded-pill bg-tone-neutral-bg" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
