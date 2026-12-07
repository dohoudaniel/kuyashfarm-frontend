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

import { ApiError } from "@/lib/api/client";
import { getDashboard, refreshAnalytics, type Dashboard } from "@/lib/api/admin";
import { Stat } from "@/components/admin/Stat";
import { formatPrice } from "@/lib/utils";

export default function AdminOverviewClient() {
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
          <h1 className="text-2xl font-bold text-gray-900">Overview</h1>
          {computedAt && (
            <p className="mt-1 text-xs text-gray-500">
              Figures as of {new Date(computedAt).toLocaleTimeString("en-NG")}
              {data?.cached ? " (cached for up to a minute)" : ""}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={async () => {
            // Clears the server's sixty-second cache, for when a figure has to
            // be current now rather than shortly.
            await refreshAnalytics().catch(() => undefined);
            void load();
          }}
          className="flex items-center gap-2 rounded-full border border-gray-300 bg-white px-4 py-2 text-sm font-medium hover:bg-gray-50"
        >
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {loading && !data ? (
        <p className="py-16 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-gray-500" />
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
                <Stat label="Net revenue" value={data.overview.net_revenue} money tone="good" />
                <Stat
                  label="Paid orders"
                  value={data.overview.paid_orders}
                  hint={`${formatPrice(data.overview.average_order_value)} average`}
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

              <p className="text-xs text-gray-500">
                More in{" "}
                <Link href="/admin/analytics" className="font-medium text-primary hover:underline">
                  Analytics
                </Link>
                .
              </p>
            </>
          )}

          {/* The one thing the dashboard cannot tell you, because it is not a
              sales figure: eighteen real products shipped with no photographs
              at all, and an empty product card is invisible in every metric. */}
          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <h2 className="font-semibold text-amber-900">Products without photographs</h2>
                <p className="mt-1 text-sm text-amber-800">
                  A product with no photograph still sells, but badly. The product list marks
                  every one that is still missing an image.
                </p>
                <Link
                  href="/admin/products"
                  className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-amber-900 hover:underline"
                >
                  Upload photographs <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
