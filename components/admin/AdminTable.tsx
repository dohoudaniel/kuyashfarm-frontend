/**
 * The back office's table (BO-2, `product-docs/14_BACK_OFFICE_SPEC.md`).
 *
 * Dense rows, a header that stays in view while the rows scroll, and a row
 * hover. On a phone (below md) each row becomes a card and each value sits
 * under its column's name, read from `data-label`.
 *
 * One DOM for both layouts. Rendering a table and a card list side by side
 * would make a screen reader read every row twice. The explicit roles keep
 * the table's meaning when `display: block` would otherwise drop it.
 *
 *   <AdminTable
 *     label="Stock levels"
 *     rows={rows}
 *     rowKey={(row) => row.id}
 *     columns={[{ key: "name", header: "Product", cell: (row) => row.name }]}
 *   />
 *
 * A detail row (BF-2): `detail(row)` returns what opens under a row (a
 * restock form, an application's details) or null while it is closed. Open
 * or closed is the screen's state, not the table's. On a computer it is a
 * full-width row under its row; on a phone it sits inside the row's card.
 * With `detail`, each row and its detail are one row group, named by the
 * row's first cell, so a screen reader hears whose detail it is.
 */

import { useId, type ReactNode } from "react";

import { EmptyState } from "@/components/ui/EmptyState";
import { cx } from "@/components/ui/cx";

export interface AdminColumn<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  align?: "start" | "end";
  className?: string;
}

export interface AdminTableProps<T> {
  /** The table's accessible name. */
  label: string;
  rows: T[];
  rowKey: (row: T) => string | number;
  columns: AdminColumn<T>[];
  emptyMessage?: string;
  className?: string;
  /** What opens under a row, or null while it is closed. */
  detail?: (row: T) => ReactNode;
  /**
   * A click anywhere on the row. A pointer convenience only: the row must
   * also hold a button that does the same, the way in from the keyboard.
   */
  onRowClick?: (row: T) => void;
}

const ROW = "border-b border-border last:border-b-0 hover:bg-canvas";
const CARD = "max-md:block max-md:rounded-card max-md:bg-white max-md:p-3 max-md:shadow-card";

function cellClasses<T>(column: AdminColumn<T>): string {
  return cx(
    "px-4 py-2.5 align-middle",
    column.align === "end" ? "md:text-right" : "md:text-left",
    "max-md:flex max-md:items-baseline max-md:justify-between max-md:gap-4 max-md:px-1 max-md:py-1 max-md:text-right",
    "max-md:before:shrink-0 max-md:before:text-left max-md:before:text-caption max-md:before:font-medium max-md:before:text-label max-md:before:content-[attr(data-label)]",
    column.className,
  );
}

/** One row and, when open, its detail: a row group of their own. */
function RowWithDetail<T>({
  row,
  columns,
  detail,
  onRowClick,
}: {
  row: T;
  columns: AdminColumn<T>[];
  detail: (row: T) => ReactNode;
  onRowClick?: (row: T) => void;
}) {
  const nameId = useId();
  const content = detail(row);
  const open = content !== null && content !== undefined && content !== false;

  return (
    <tbody role="rowgroup" aria-labelledby={nameId} className={cx("border-b border-border last:border-b-0 max-md:border-b-0", CARD)}>
      <tr
        role="row"
        onClick={onRowClick && (() => onRowClick(row))}
        className={cx("hover:bg-canvas max-md:block", onRowClick && "cursor-pointer")}
      >
        {columns.map((column, index) => (
          <td
            key={column.key}
            id={index === 0 ? nameId : undefined}
            role="cell"
            data-label={column.header}
            className={cellClasses(column)}
          >
            {column.cell(row)}
          </td>
        ))}
      </tr>
      {open && (
        <tr role="row" className="max-md:block">
          <td
            role="cell"
            colSpan={columns.length}
            className="px-4 pb-4 pt-1 max-md:mt-2 max-md:block max-md:border-t max-md:border-border max-md:px-1 max-md:pb-1 max-md:pt-3"
          >
            {content}
          </td>
        </tr>
      )}
    </tbody>
  );
}

export function AdminTable<T>({
  label,
  rows,
  rowKey,
  columns,
  emptyMessage = "Nothing here yet.",
  className,
  detail,
  onRowClick,
}: AdminTableProps<T>) {
  if (rows.length === 0) return <EmptyState title={emptyMessage} />;

  return (
    // A named region in the tab order, so a keyboard can scroll it even when
    // nothing inside is focusable (axe scrollable-region-focusable, BO-8).
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cx(
        "md:max-h-[calc(100vh-14rem)] md:overflow-auto md:rounded-card md:bg-white md:shadow-card",
        "rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action",
        className,
      )}
    >
      <table
        role="table"
        aria-label={label}
        className={cx("w-full text-small text-ink max-md:block", detail && "max-md:space-y-3")}
      >
        <thead role="rowgroup" className="max-md:sr-only">
          <tr role="row">
            {columns.map((column) => (
              <th
                key={column.key}
                role="columnheader"
                scope="col"
                className={cx(
                  "sticky top-0 z-10 border-b border-border bg-white px-4 py-2.5 text-caption font-semibold text-label",
                  column.align === "end" ? "text-right" : "text-left",
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        {detail ? (
          rows.map((row) => (
            <RowWithDetail key={rowKey(row)} row={row} columns={columns} detail={detail} onRowClick={onRowClick} />
          ))
        ) : (
          <tbody role="rowgroup" className="max-md:block max-md:space-y-3">
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                role="row"
                onClick={onRowClick && (() => onRowClick(row))}
                className={cx(ROW, CARD, "max-md:border-b-0", onRowClick && "cursor-pointer")}
              >
                {columns.map((column) => (
                  <td key={column.key} role="cell" data-label={column.header} className={cellClasses(column)}>
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        )}
      </table>
    </div>
  );
}
