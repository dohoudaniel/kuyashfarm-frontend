"use client";

/**
 * One product's stock ledger, and whether it explains the count.
 *
 * Every change to a count is an append-only ledger entry: restocks and
 * stocktake corrections with the person and their note, reservations and
 * sales from orders. When a count looks wrong this is where to look, and the
 * check underneath says whether the entries add up to what is on hand. Both
 * endpoints existed with no screen (A1 section 8).
 */

import { useCallback, useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";

import { ApiError } from "@/lib/api/client";
import {
  checkLedger,
  listLedger,
  type InventoryRow,
  type LedgerCheck,
  type StockMovement,
} from "@/lib/api/admin";

const TYPE_LABEL: Record<StockMovement["movement_type"], string> = {
  RESTOCK: "Restock",
  SALE: "Sale",
  RESERVATION: "Reserved for an order",
  RELEASE: "Reservation released",
  ADJUSTMENT: "Stocktake correction",
  RETURN: "Customer return",
};

/** Signed, with a real minus sign so it reads as a quantity, not a hyphen. */
function signed(delta: number): string {
  if (delta > 0) return `+${delta}`;
  if (delta < 0) return `−${Math.abs(delta)}`;
  return "0";
}

export function LedgerPanel({ row, onClose }: { row: InventoryRow; onClose: () => void }) {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [check, setCheck] = useState<LedgerCheck | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPage = useCallback(
    async (n: number) => {
      setLoading(true);
      try {
        const result = await listLedger({ product: row.product_slug, page: n });
        setMovements((prev) => (n === 1 ? result.results : [...prev, ...result.results]));
        setHasMore(Boolean(result.next));
        setPage(n);
        setError("");
      } catch (caught) {
        setError(caught instanceof ApiError ? caught.message : "Could not load the ledger.");
      } finally {
        setLoading(false);
      }
    },
    [row.product_slug],
  );

  useEffect(() => {
    void loadPage(1);
    checkLedger(row.product_slug).then(setCheck, () => setCheck(null));
  }, [loadPage, row.product_slug]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ledger-heading"
        className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-gray-200 p-5">
          <div>
            <h2 id="ledger-heading" className="text-lg font-bold text-gray-900">
              Stock history: {row.product_name}
            </h2>
            <p className="text-sm text-gray-600">Newest first. On hand now: {row.quantity_on_hand}.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close stock history"
            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          {check &&
            (check.reconciles ? (
              <p className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">
                The ledger adds up to {check.ledger_total}, the count on hand.
              </p>
            ) : (
              <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
                The ledger does not add up: its movements total {check.ledger_total}, but{" "}
                {check.quantity_on_hand} are on hand. Something changed the count without a ledger
                entry. Do not correct it with a stocktake until you know what.
              </p>
            ))}

          {error ? (
            <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>
          ) : !loading && movements.length === 0 ? (
            <p className="text-sm text-gray-600">No movements recorded for this product yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-gray-200 text-left text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-3 py-2">When</th>
                    <th className="px-3 py-2">What</th>
                    <th className="px-3 py-2 text-right">Change</th>
                    <th className="px-3 py-2 text-right">On hand</th>
                    <th className="px-3 py-2">By</th>
                    <th className="px-3 py-2">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {movements.map((m) => (
                    <tr key={m.id}>
                      <td className="whitespace-nowrap px-3 py-2 text-gray-600">
                        {new Date(m.created_at).toLocaleString("en-NG", {
                          dateStyle: "medium",
                          timeStyle: "short",
                          timeZone: "Africa/Lagos",
                        })}
                      </td>
                      <td className="px-3 py-2">{TYPE_LABEL[m.movement_type] ?? m.movement_type}</td>
                      <td className={`px-3 py-2 text-right font-medium ${m.quantity_delta < 0 ? "text-red-700" : "text-green-700"}`}>
                        {signed(m.quantity_delta)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right text-gray-600">
                        {m.quantity_before} → {m.quantity_after}
                      </td>
                      <td className="px-3 py-2 text-gray-600">
                        {m.performed_by_email || (m.reference_type ? `${m.reference_type} (automatic)` : "System")}
                      </td>
                      <td className="px-3 py-2 text-gray-600">{m.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {loading && (
            <p className="flex items-center gap-2 text-sm text-gray-500">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading…
            </p>
          )}
          {hasMore && !loading && !error && (
            <button type="button" onClick={() => void loadPage(page + 1)}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50">
              Show older movements
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
