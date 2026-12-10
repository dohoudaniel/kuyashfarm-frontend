"use client";

/**
 * The first screen after signing in.
 *
 * Answers "what needs me today?" rather than showing a wall of charts. The
 * first row is somebody waiting: an unpaid order, an application nobody has
 * decided, a product nobody can buy, an academy seat not yet paid for. The
 * second row is the headline business figures; the rest is in Analytics.
 *
 * The API groups its figures (`overview`, `alerts`, `academy`). This page once
 * rendered only top-level numbers and so showed none of them.
 *
 * Analytics figures are cached for sixty seconds server-side and carry
 * `computed_at`, so the age is shown rather than implied. A number with no age
 * on it invites people to refresh until it "updates".
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Loader2, RefreshCw } from "lucide-react";

import { ApiError } from "@kuyash/api/client";
import { getDashboard, refreshAnalytics, type Dashboard } from "@kuyash/api/admin";
import { Stat } from "./parts/Stat";
import { Button } from "@kuyash/ui/Button";
import { formatPrice } from "@kuyash/ui/utils";
import { useBackofficeRouting } from "./routing";
import { useAuth } from "@kuyash/auth/AuthContext";
import { holds } from "@kuyash/auth/abilities";

export default function AdminOverviewClient() {
  const routing = useBackofficeRouting();
  const { user } = useAuth();
  const seesMoney = holds(user, "analytics.finance");
  const [data, setData] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    try {
      setData(await getDashboard());
      setError("");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load the dashboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const computedAt = data?.computed_at ?? null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-h3 font-semibold text-ink">Overview</h1>
          {computedAt && (
            <p className="mt-1 text-small text-body">
              Figures as of {new Date(computedAt).toLocaleTimeString("en-NG")}
              {data?.cached ? " (cached for up to a minute)" : ""}
            </p>
          )}
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={async () => {
            // Clears the server's sixty-second cache, for when a figure has to
            // be current now rather than shortly.
            await refreshAnalytics().catch(() => undefined);
            void load();
          }}
        >
          <RefreshCw aria-hidden className="h-4 w-4" /> Refresh
        </Button>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-input bg-tone-danger-bg px-4 py-3 text-small text-tone-danger"
        >
          {error}
        </div>
      )}

      {loading && !data ? (
        <p role="status" className="py-16 text-center">
          <Loader2 aria-hidden className="mx-auto h-6 w-6 animate-spin text-body" />
          <span className="sr-only">Loading</span>
        </p>
      ) : (
        <>
          {data && (
            <>
              {/* Somebody is waiting on each of these. They come first. */}
              <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Stat
                  label="Awaiting payment"
                  value={data.overview.pending_orders}
                  hint="Orders placed, not yet paid"
                />
                <Stat
                  label="Applications to review"
                  value={data.alerts.pending + data.alerts.under_review}
                  hint={`${data.alerts.under_review} claimed`}
                  tone={data.alerts.pending + data.alerts.under_review > 0 ? "warn" : "default"}
                />
                <Stat
                  label="Out of stock"
                  value={data.alerts.out_of_stock}
                  hint={`${data.alerts.products_needing_reorder} running low`}
                  tone={data.alerts.out_of_stock > 0 ? "warn" : "default"}
                />
                <Stat
                  label="Academy seats unpaid"
                  value={data.academy.awaiting_payment}
                  hint={`${data.academy.upcoming_classes} upcoming classes`}
                />
              </section>

              <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {/* Takings are an administrator's (spec 24, decision 3): the
                    API leaves them out for staff, so the tiles go too. */}
                {seesMoney && (
                  <Stat label="Net revenue" value={data.overview.net_revenue} money tone="good" />
                )}
                <Stat
                  label="Paid orders"
                  value={data.overview.paid_orders}
                  hint={seesMoney ? `${formatPrice(data.overview.average_order_value)} average` : undefined}
                />
                <Stat
                  label="Items sold"
                  value={data.overview.items_sold}
                  hint={`${data.overview.distinct_customers} customers`}
                />
                <Stat
                  label="Academy seats taken"
                  value={`${data.academy.seats_taken} of ${data.academy.seats_offered}`}
                />
              </section>

              {seesMoney && (
                <p className="text-small text-body">
                  More in{" "}
                  <Link href={routing.href("/analytics")} className="font-semibold text-action hover:underline">
                    Analytics
                  </Link>
                  .
                </p>
              )}
            </>
          )}

          {/* The one thing the dashboard cannot tell you, because it is not a
              sales figure: eighteen real products shipped with no photographs
              at all, and an empty product card is invisible in every metric. */}
          <section className="rounded-card bg-white p-5 shadow-card">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-tone-warning-bg text-tone-warning">
                <AlertTriangle aria-hidden className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-ink">Products without photographs</h2>
                <p className="mt-1 text-small text-body">
                  A product with no photograph still sells, but badly. The product list marks
                  every one that is still missing an image.
                </p>
                <Link
                  href={routing.href("/products")}
                  className="mt-2 inline-flex min-h-11 items-center gap-1 text-small font-semibold text-action hover:underline"
                >
                  Upload photographs <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
