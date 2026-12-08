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
 */

import type { ReactNode } from "react";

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
}

export function AdminTable<T>({
  label,
  rows,
  rowKey,
  columns,
  emptyMessage = "Nothing here yet.",
  className,
}: AdminTableProps<T>) {
  if (rows.length === 0) return <EmptyState title={emptyMessage} />;

  return (
    <div
      className={cx(
        "md:max-h-[calc(100vh-14rem)] md:overflow-auto md:rounded-card md:bg-white md:shadow-card",
        className,
      )}
    >
      <table role="table" aria-label={label} className="w-full text-small text-ink max-md:block">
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
        <tbody role="rowgroup" className="max-md:block max-md:space-y-3">
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              role="row"
              className="border-b border-border last:border-b-0 hover:bg-canvas max-md:block max-md:rounded-card max-md:border-b-0 max-md:bg-white max-md:p-3 max-md:shadow-card"
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  role="cell"
                  data-label={column.header}
                  className={cx(
                    "px-4 py-2.5 align-middle",
                    column.align === "end" ? "md:text-right" : "md:text-left",
                    "max-md:flex max-md:items-baseline max-md:justify-between max-md:gap-4 max-md:px-1 max-md:py-1 max-md:text-right",
                    "max-md:before:shrink-0 max-md:before:text-left max-md:before:text-caption max-md:before:font-medium max-md:before:text-label max-md:before:content-[attr(data-label)]",
                    column.className,
                  )}
                >
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
