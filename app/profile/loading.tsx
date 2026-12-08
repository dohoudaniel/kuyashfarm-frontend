/**
 * Streamed while the route's data is being fetched.
 *
 * Keep this alongside the route when moving it — losing it turns a slow
 * request into a blank screen. Its shape follows the account page: the
 * identity card, then the sections beside the open panel.
 */

export default function ProfileLoading() {
  return (
    <div className="min-h-screen bg-cream pb-section pt-28" role="status">
      <span className="sr-only">Loading your account</span>
      <div className="mx-auto max-w-content px-4 sm:px-6 lg:px-8" aria-hidden>
        <div className="overflow-hidden rounded-card border border-border bg-white">
          <div className="h-24 animate-pulse bg-tone-neutral-bg" />
          <div className="space-y-2 px-6 pb-6 pt-4">
            <div className="h-8 w-48 animate-pulse rounded-input bg-tone-neutral-bg" />
            <div className="h-4 w-56 animate-pulse rounded-pill bg-tone-neutral-bg" />
          </div>
        </div>
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-4">
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-14 animate-pulse rounded-card bg-white" />
            ))}
          </div>
          <div className="rounded-card border border-border bg-white p-6 lg:col-span-3">
            <div className="mb-6 h-6 w-40 animate-pulse rounded-input bg-tone-neutral-bg" />
            <div className="space-y-5">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <div className="h-3 w-24 animate-pulse rounded-pill bg-tone-neutral-bg" />
                  <div className="h-11 animate-pulse rounded-input bg-tone-neutral-bg" />
                </div>
              ))}
            </div>
            <div className="mt-6 h-11 w-36 animate-pulse rounded-pill bg-tone-neutral-bg" />
          </div>
        </div>
      </div>
    </div>
  );
}
