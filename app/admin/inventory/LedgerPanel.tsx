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

import { Button } from "@/components/ui/Button";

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ledger-heading"
        className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-card bg-white shadow-dropdown"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border p-5">
          <div>
            <h2 id="ledger-heading" className="text-lead font-semibold text-ink">
              Stock history: {row.product_name}
            </h2>
            <p className="text-small text-body">Newest first. On hand now: {row.quantity_on_hand}.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close stock history"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-input text-body hover:bg-canvas hover:text-ink">
            <X aria-hidden className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          {check &&
            (check.reconciles ? (
              <p className="rounded-input bg-tone-success-bg px-4 py-3 text-small text-tone-success">
                The ledger adds up to {check.ledger_total}, the count on hand.
              </p>
            ) : (
              <p role="alert" className="rounded-input bg-tone-danger-bg px-4 py-3 text-small text-tone-danger">
                The ledger does not add up: its movements total {check.ledger_total}, but{" "}
                {check.quantity_on_hand} are on hand. Something changed the count without a ledger
                entry. Do not correct it with a stocktake until you know what.
              </p>
            ))}

          {error ? (
            <p className="rounded-input bg-tone-danger-bg px-4 py-3 text-small text-tone-danger">{error}</p>
          ) : !loading && movements.length === 0 ? (
            <p className="text-small text-body">No movements recorded for this product yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-small text-ink">
                <thead className="border-b border-border text-left text-caption font-semibold text-label">
                  <tr>
                    <th className="px-3 py-2">When</th>
                    <th className="px-3 py-2">What</th>
                    <th className="px-3 py-2 text-right">Change</th>
                    <th className="px-3 py-2 text-right">On hand</th>
                    <th className="px-3 py-2">By</th>
                    <th className="px-3 py-2">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {movements.map((m) => (
                    <tr key={m.id}>
                      <td className="whitespace-nowrap px-3 py-2 text-body">
                        {new Date(m.created_at).toLocaleString("en-NG", {
                          dateStyle: "medium",
                          timeStyle: "short",
                          timeZone: "Africa/Lagos",
                        })}
                      </td>
                      <td className="px-3 py-2">{TYPE_LABEL[m.movement_type] ?? m.movement_type}</td>
                      <td className={`px-3 py-2 text-right font-medium ${m.quantity_delta < 0 ? "text-tone-danger" : "text-tone-success"}`}>
                        {signed(m.quantity_delta)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right text-body">
                        {m.quantity_before} → {m.quantity_after}
                      </td>
                      <td className="px-3 py-2 text-body">
                        {m.performed_by_email || (m.reference_type ? `${m.reference_type} (automatic)` : "System")}
                      </td>
                      <td className="px-3 py-2 text-body">{m.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {loading && (
            <p className="flex items-center gap-2 text-small text-body">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading…
            </p>
          )}
          {hasMore && !loading && !error && (
            <Button variant="secondary" size="sm" onClick={() => void loadPage(page + 1)}>
              Show older movements
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
