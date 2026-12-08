export default function ShopLoading() {
  return (
    <div className="min-h-screen bg-cream pb-section pt-24" aria-busy="true" aria-label="Loading products">
      <div className="content-container">
        {/* Breadcrumb and heading */}
        <div className="mb-8 space-y-3">
          <div className="h-4 w-32 animate-pulse rounded-pill bg-tone-neutral-bg" />
          <div className="h-10 w-56 animate-pulse rounded-input bg-tone-neutral-bg" />
        </div>

        {/* Controls */}
        <div className="mb-8 h-24 animate-pulse rounded-card border border-border bg-white" />

        {/* Product grid */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-card border border-border bg-white">
              <div className="aspect-square w-full animate-pulse bg-tone-neutral-bg" />
              <div className="space-y-3 p-4">
                <div className="h-4 w-3/4 animate-pulse rounded-pill bg-tone-neutral-bg" />
                <div className="h-5 w-20 animate-pulse rounded-pill bg-tone-neutral-bg" />
                <div className="flex items-center justify-between pt-1">
                  <div className="h-5 w-20 animate-pulse rounded-pill bg-tone-neutral-bg" />
                  <div className="h-11 w-24 animate-pulse rounded-pill bg-tone-neutral-bg" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
