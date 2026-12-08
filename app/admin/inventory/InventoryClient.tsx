"use client";

/**
 * Stock control.
 *
 * Two deliberately different actions, and conflating them is how a ledger
 * stops explaining anything:
 *
 *  * **Restock** adds a delivery — a relative change, "+40 arrived".
 *  * **Adjust** sets an absolute figure after a stocktake — "there are 37,
 *    whatever we thought".
 *
 * Both write a `StockMovement`; `quantity_on_hand` is never written directly.
 * The distinction is what lets somebody later ask "why is this number what it
 * is" and get an answer.
 *
 * `quantity_available` is on-hand minus reserved. It can be lower than on-hand
 * without anything being wrong — those units are in baskets mid-checkout.
 */

import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { History, PackagePlus, RefreshCw, SlidersHorizontal } from "lucide-react";

import { ApiError } from "@/lib/api/client";
import { adjustStock, listInventory, restock, type InventoryRow } from "@/lib/api/admin";
import { DataScreen, ScrollableTable } from "@/components/admin/DataScreen";
import { FilterBar } from "@/components/admin/FilterBar";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { StatusPill } from "@/components/ui/StatusPill";
import type { StockStatus } from "@/lib/api/types";
import { LedgerPanel } from "./LedgerPanel";

type StockAction = "restock" | "adjust";

const ROW_BUTTON =
  "inline-flex min-h-11 items-center gap-1.5 rounded-input border border-control bg-white px-3 text-small font-medium text-ink hover:bg-canvas";

export default function InventoryClient() {
  const [rows, setRows] = useState<InventoryRow[]>([]);
  const [search, setSearch] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [history, setHistory] = useState<InventoryRow | null>(null);
  // The inline restock or adjust form (BO-4; it was the browser prompt box).
  const [open, setOpen] = useState<{ row: InventoryRow; action: StockAction } | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await listInventory({
        search: search.trim() || undefined,
        low_stock: lowOnly || undefined,
      });
      setRows(page.results);
      setError("");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load inventory.");
    } finally {
      setLoading(false);
    }
  }, [search, lowOnly]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 300);
    return () => clearTimeout(timer);
  }, [load]);

  function openForm(row: InventoryRow, action: StockAction, button: HTMLButtonElement) {
    opener.current = button;
    setOpen({ row, action });
  }

  /** Close the form without sending anything; focus goes back to its button. */
  function closeForm() {
    setOpen(null);
    opener.current?.focus();
  }

  async function onRestock(row: InventoryRow, quantity: number) {
    try {
      await restock(row.product_slug, quantity, "Restocked from the back office");
      setOpen(null);
      setMessage(`Added ${quantity} to ${row.product_name}.`);
      void load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not restock that.");
    }
  }

  async function onAdjust(row: InventoryRow, quantity: number) {
    try {
      await adjustStock(row.product_slug, quantity, "Stocktake correction");
      setOpen(null);
      setMessage(`${row.product_name} set to ${quantity}.`);
      void load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not adjust that.");
    }
  }

  return (
    <DataScreen
      title="Inventory"
      description="Every change writes to the stock ledger, so any figure can be explained afterwards."
      loading={loading}
      error={error}
      message={message}
      empty={rows.length === 0}
      emptyMessage="No products match that."
      toolbar={
        <Button variant="secondary" size="sm" onClick={() => void load()}>
          <RefreshCw aria-hidden className="h-4 w-4" /> Refresh
        </Button>
      }
    >
      <FilterBar
        search={{
          label: "Search inventory",
          value: search,
          onChange: setSearch,
          placeholder: "Search: Tomatoes or VEG-019",
        }}
        active={search !== "" || lowOnly}
        onClear={() => {
          setSearch("");
          setLowOnly(false);
        }}
      >
        <label className="flex min-h-11 items-center gap-2 rounded-input border border-control bg-white px-3 text-small text-ink">
          <input
            type="checkbox"
            checked={lowOnly}
            onChange={(event) => setLowOnly(event.target.checked)}
            className="h-4 w-4 accent-action"
          />
          Low stock only
        </label>
      </FilterBar>

      <ScrollableTable label="Stock levels">
        <thead className="border-b border-border text-left text-caption font-semibold text-label">
          <tr>
            <th className="px-4 py-2.5">Product</th>
            <th className="px-4 py-2.5">On hand</th>
            <th className="px-4 py-2.5">Reserved</th>
            <th className="px-4 py-2.5">Available</th>
            <th className="px-4 py-2.5">Status</th>
            <th className="px-4 py-2.5">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((row) => (
            <Fragment key={row.product}>
              <tr className="hover:bg-canvas">
                <td className="px-4 py-2.5">
                  <div className="font-medium text-ink">{row.product_name}</div>
                  <div className="font-code text-caption text-body">{row.sku}</div>
                </td>
                <td className="px-4 py-2.5">{row.quantity_on_hand}</td>
                {/* Not a discrepancy: these units are in baskets mid-checkout. */}
                <td className="px-4 py-2.5 text-body">{row.quantity_reserved}</td>
                <td className="px-4 py-2.5 font-medium">{row.quantity_available}</td>
                <td className="px-4 py-2.5">
                  <StatusPill kind="stock" status={row.stock_status as StockStatus} />
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      aria-expanded={open?.row.product === row.product && open.action === "restock"}
                      onClick={(event) => openForm(row, "restock", event.currentTarget)}
                      className={ROW_BUTTON}
                    >
                      <PackagePlus aria-hidden className="h-4 w-4" /> Restock
                    </button>
                    <button
                      type="button"
                      aria-expanded={open?.row.product === row.product && open.action === "adjust"}
                      onClick={(event) => openForm(row, "adjust", event.currentTarget)}
                      className={ROW_BUTTON}
                    >
                      <SlidersHorizontal aria-hidden className="h-4 w-4" /> Adjust
                    </button>
                    <button
                      type="button"
                      onClick={() => setHistory(row)}
                      aria-label={`History of ${row.product_name}`}
                      className={ROW_BUTTON}
                    >
                      <History aria-hidden className="h-4 w-4" /> History
                    </button>
                  </div>
                </td>
              </tr>
              {open?.row.product === row.product && (
                <tr className="bg-canvas">
                  <td colSpan={6} className="px-4 py-3">
                    <StockForm
                      key={open.action}
                      row={row}
                      action={open.action}
                      onCancel={closeForm}
                      onSend={(quantity) =>
                        open.action === "restock" ? onRestock(row, quantity) : onAdjust(row, quantity)
                      }
                    />
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </ScrollableTable>
      {history && <LedgerPanel row={history} onClose={() => setHistory(null)} />}
    </DataScreen>
  );
}

/**
 * Restock or adjust one product, inline under its row. The same checks the
 * prompt's answer had: a restock is a whole number above zero, a stocktake
 * count a whole number of zero or more. An empty answer sends nothing.
 */
function StockForm({
  row,
  action,
  onCancel,
  onSend,
}: {
  row: InventoryRow;
  action: StockAction;
  onCancel: () => void;
  onSend: (quantity: number) => Promise<void>;
}) {
  const restocking = action === "restock";
  const [answer, setAnswer] = useState(restocking ? "" : String(row.quantity_on_hand));
  const [problem, setProblem] = useState("");
  const [sending, setSending] = useState(false);
  // Input takes no ref, so the field is found through its form.
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    form.current?.querySelector("input")?.focus();
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!answer.trim()) return;

    const quantity = Number(answer);
    if (restocking ? !Number.isInteger(quantity) || quantity <= 0 : !Number.isInteger(quantity) || quantity < 0) {
      setProblem(restocking ? "Enter a whole number greater than zero." : "Enter a whole number of zero or more.");
      return;
    }

    setProblem("");
    setSending(true);
    try {
      await onSend(quantity);
    } finally {
      setSending(false);
    }
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      onCancel();
    }
  }

  return (
    <form
      ref={form}
      aria-label={`${restocking ? "Restock" : "Adjust stock"}: ${row.product_name}`}
      onSubmit={submit}
      onKeyDown={onKeyDown}
      className="flex flex-wrap items-end gap-3"
    >
      <Field
        label={restocking ? `How many ${row.product_name} arrived?` : `Counted how many ${row.product_name}?`}
        hint={restocking ? undefined : "This sets the figure absolutely, it does not add."}
        error={problem || undefined}
        className="min-w-48 flex-1"
      >
        <Input
          inputMode="numeric"
          value={answer}
          onChange={(event) => setAnswer(event.target.value)}
        />
      </Field>
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={sending}>
          {restocking ? "Record delivery" : "Adjust stock"}
        </Button>
        <Button variant="secondary" size="sm" onClick={onCancel} disabled={sending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
