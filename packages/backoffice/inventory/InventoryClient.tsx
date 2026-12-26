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

import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { History, PackagePlus, RefreshCw, SlidersHorizontal } from "lucide-react";

import { ApiError } from "@kuyash/api/client";
import { adjustStock, listInventory, restock, type InventoryRow } from "@kuyash/api/admin";
import { randomUUID } from "@kuyash/api/uuid";
import { AdminTable } from "../parts/AdminTable";
import { DataScreen } from "../parts/DataScreen";
import { FilterBar } from "../parts/FilterBar";
import { Button } from "@kuyash/ui/Button";
import { Field, Input, Select } from "@kuyash/ui/Field";
import { StatusPill } from "@kuyash/ui/StatusPill";
import type { StockStatus } from "@kuyash/api/types";
import { LedgerPanel } from "./LedgerPanel";
import { ShowMore, usePages } from "../parts/usePages";
import { useSearchLoad } from "../parts/useSearchLoad";

type StockAction = "restock" | "adjust";

/** Why a count changed, kept in the stock history (A4 UX-25). */
const REASONS = ["Stocktake correction", "Spoiled", "Damaged", "Used on the farm", "Lost or stolen"] as const;

const ROW_BUTTON =
  "inline-flex min-h-11 items-center gap-1.5 rounded-input border border-control bg-white px-3 text-small font-medium text-ink hover:bg-canvas";

export default function InventoryClient() {
  const [search, setSearch] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [message, setMessage] = useState("");
  const [history, setHistory] = useState<InventoryRow | null>(null);
  // The inline restock or adjust form (BO-4; it was the browser prompt box).
  const [open, setOpen] = useState<{ row: InventoryRow; action: StockAction } | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);

  const fetchPage = useCallback(
    (page: number) =>
      listInventory({ search: search.trim() || undefined, low_stock: lowOnly || undefined, page }),
    [search, lowOnly],
  );
  const { rows, loading, error, setError, load, replace, more } = usePages(fetchPage, "Could not load inventory.");

  // At once when the screen opens; a search waits for typing to stop.
  useSearchLoad(load);

  function openForm(row: InventoryRow, action: StockAction, button: HTMLButtonElement) {
    opener.current = button;
    setOpen({ row, action });
  }

  /** Close the form without sending anything; focus goes back to its button. */
  function closeForm() {
    setOpen(null);
    opener.current?.focus();
  }

  async function onRestock(row: InventoryRow, quantity: number, key: string) {
    try {
      replace(row.id, await restock(row.product_slug, quantity, "Restocked from the back office", key));
      setOpen(null);
      setError("");
      setMessage(`Added ${quantity} to ${row.product_name}.`);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not restock that.");
    }
  }

  async function onAdjust(row: InventoryRow, quantity: number, reason: string) {
    try {
      replace(row.id, await adjustStock(row.product_slug, quantity, row.quantity_on_hand, reason));
      setOpen(null);
      setError("");
      setMessage(`${row.product_name} set to ${quantity}.`);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        // Units moved while the form was open. Show the new count first.
        setOpen(null);
        await load();
      }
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

      <AdminTable
        label="Stock levels"
        rows={rows}
        rowKey={(row) => row.id}
        columns={[
          {
            key: "product",
            header: "Product",
            cell: (row) => (
              <div className="text-left">
                <div className="font-medium text-ink">{row.product_name}</div>
                <div className="font-code text-caption text-body">{row.sku}</div>
              </div>
            ),
          },
          { key: "on-hand", header: "On hand", cell: (row) => row.quantity_on_hand },
          {
            // Not a discrepancy: these units are in baskets mid-checkout.
            key: "reserved",
            header: "Reserved",
            className: "text-body",
            cell: (row) => row.quantity_reserved,
          },
          { key: "available", header: "Available", className: "font-medium", cell: (row) => row.quantity_available },
          {
            key: "status",
            header: "Status",
            cell: (row) => <StatusPill kind="stock" status={row.stock_status as StockStatus} />,
          },
          {
            key: "actions",
            header: "Actions",
            cell: (row) => (
              <div className="flex flex-wrap justify-end gap-1.5 md:justify-start">
                <button
                  type="button"
                  aria-expanded={open?.row.id === row.id && open.action === "restock"}
                  onClick={(event) => openForm(row, "restock", event.currentTarget)}
                  className={ROW_BUTTON}
                >
                  <PackagePlus aria-hidden className="h-4 w-4" /> Restock
                </button>
                <button
                  type="button"
                  aria-expanded={open?.row.id === row.id && open.action === "adjust"}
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
            ),
          },
        ]}
        detail={(row) =>
          open?.row.id === row.id ? (
            <div className="rounded-input bg-canvas px-4 py-3">
              <StockForm
                key={open.action}
                row={row}
                action={open.action}
                onCancel={closeForm}
                onSend={(quantity, key, reason) =>
                  // The row as it was when the form opened: the count the clerk saw.
                  open.action === "restock" ? onRestock(row, quantity, key) : onAdjust(open.row, quantity, reason)
                }
              />
            </div>
          ) : null
        }
      />
      <ShowMore {...more} />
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
  onSend: (quantity: number, key: string, reason: string) => Promise<void>;
}) {
  const restocking = action === "restock";
  const [answer, setAnswer] = useState(restocking ? "" : String(row.quantity_on_hand));
  const [reason, setReason] = useState<string>(REASONS[0]);
  const [problem, setProblem] = useState("");
  const [sending, setSending] = useState(false);
  // One key for each opening: pressing again after a lost answer is the same
  // delivery, and must not be counted twice (A4 FE-15).
  const [key] = useState(() => randomUUID());
  const field = useRef<HTMLInputElement>(null);
  const held = row.quantity_reserved;

  useEffect(() => {
    field.current?.focus();
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!answer.trim()) return;

    const quantity = Number(answer);
    if (restocking ? !Number.isInteger(quantity) || quantity <= 0 : !Number.isInteger(quantity) || quantity < 0) {
      setProblem(restocking ? "Enter a whole number greater than zero." : "Enter a whole number of zero or more.");
      return;
    }
    // Units held for open orders cannot be counted away (P8-F-7): the API
    // refuses, so say why here, where the count was typed.
    if (!restocking && quantity < held) {
      setProblem(
        `${held} ${row.product_name} are held for orders, so the count cannot go below ${held}. Cancel or fulfil those orders first.`,
      );
      return;
    }

    setProblem("");
    setSending(true);
    try {
      await onSend(quantity, key, reason);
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
      aria-label={`${restocking ? "Restock" : "Adjust stock"}: ${row.product_name}`}
      onSubmit={submit}
      onKeyDown={onKeyDown}
      className="flex flex-wrap items-end gap-3"
    >
      <Field
        label={restocking ? `How many ${row.product_name} arrived?` : `Counted how many ${row.product_name}?`}
        hint={
          restocking
            ? undefined
            : `This sets the figure absolutely, it does not add.${
                held > 0 ? ` ${held} are held for orders, so the count cannot go below ${held}.` : ""
              }`
        }
        error={problem || undefined}
        className="min-w-48 flex-1"
      >
        <Input
          ref={field}
          inputMode="numeric"
          value={answer}
          onChange={(event) => setAnswer(event.target.value)}
        />
      </Field>
      {!restocking && (
        <Field label="Why did it change?" className="min-w-48">
          <Select value={reason} onChange={(event) => setReason(event.target.value)}>
            {REASONS.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </Select>
        </Field>
      )}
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
