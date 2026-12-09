import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { AdminTable } from "@/components/admin/AdminTable";
import { DataScreen, ScrollableTable, StatusPill } from "@/components/admin/DataScreen";
import { FilterBar } from "@/components/admin/FilterBar";
import { FormSection } from "@/components/admin/FormSection";
import { Columns, Panel, Stat } from "@/components/admin/Stat";
import { Field, Input } from "@/components/ui/Field";
import { STATUS_TONES, statusText } from "@/components/ui/status";

/**
 * The back office's shared parts (Phase 7 step 6, BO-2;
 * `product-docs/14_BACK_OFFICE_SPEC.md`).
 *
 * Every screen is built from these, so they carry the tokens: no Tailwind
 * grey, green, red or amber utilities, which were the second visual language
 * (audit D-14).
 */

const RAW_COLOUR = /\b(?:bg|text|border|ring|divide|from|to|via)-(?:gray|slate|zinc|neutral|stone|red|green|amber|yellow|emerald|blue)-\d/;

function expectTokensOnly(container: HTMLElement) {
  const classes = Array.from(container.querySelectorAll("[class]")).map((el) => el.getAttribute("class") ?? "");
  expect(classes.filter((value) => RAW_COLOUR.test(value))).toEqual([]);
}

describe("the frame of a screen (DataScreen)", () => {
  it("has one h1, a description and an actions slot", () => {
    const { container } = render(
      <DataScreen title="Orders" description="Every order, newest first." toolbar={<button>Refresh</button>} loading={false}>
        <p>rows</p>
      </DataScreen>,
    );
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Orders" })).toBeInTheDocument();
    expect(screen.getByText("Every order, newest first.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refresh" })).toBeInTheDocument();
    expect(screen.getByText("rows")).toBeInTheDocument();
    expectTokensOnly(container);
  });

  it("says it is loading, to a screen reader as well", () => {
    render(
      <DataScreen title="Orders" loading>
        <p>rows</p>
      </DataScreen>,
    );
    expect(screen.getByRole("status")).toHaveTextContent(/loading/i);
    expect(screen.queryByText("rows")).not.toBeInTheDocument();
  });

  it("shows a failure as an alert and never as an empty list", () => {
    const { container } = render(
      <DataScreen title="Orders" loading={false} error="We could not load the orders." empty>
        <p>rows</p>
      </DataScreen>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("We could not load the orders.");
    expect(screen.queryByText("Nothing here yet.")).not.toBeInTheDocument();
    expectTokensOnly(container);
  });

  it("shows an empty list as the shared empty state", () => {
    const { container } = render(
      <DataScreen title="Orders" loading={false} empty emptyMessage="No orders yet.">
        <p>rows</p>
      </DataScreen>,
    );
    expect(screen.getByText("No orders yet.")).toBeInTheDocument();
    expect(screen.queryByText("rows")).not.toBeInTheDocument();
    expectTokensOnly(container);
  });

  it("announces a success message politely", () => {
    const { container } = render(
      <DataScreen title="Orders" loading={false} message="Order marked as packed.">
        <p>rows</p>
      </DataScreen>,
    );
    expect(screen.getByText("Order marked as packed.").closest("[role=status]")).not.toBeNull();
    expectTokensOnly(container);
  });
});

describe("a table that scrolls sideways (ScrollableTable)", () => {
  it("is a named region a keyboard can reach and scroll (BO-8)", () => {
    // On a phone the table is wider than the screen. With nothing focusable
    // inside (every application decided, say), a keyboard could not scroll
    // it: axe scrollable-region-focusable.
    render(
      <ScrollableTable label="Applications">
        <tbody>
          <tr>
            <td>Ada</td>
          </tr>
        </tbody>
      </ScrollableTable>,
    );
    const region = screen.getByRole("region", { name: "Applications" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(within(region).getByRole("table", { name: "Applications" })).toBeInTheDocument();
  });
});

describe("the back office's status pill", () => {
  it("writes a status in sentence case, in a status tone", () => {
    const { container } = render(<StatusPill status="PENDING_PAYMENT" />);
    expect(screen.getByText("Pending payment")).toHaveClass("bg-tone-warning-bg");
    expectTokensOnly(container);
  });

  it("keeps the meanings it had: done is success, stopped is danger, the rest neutral", () => {
    render(
      <>
        <StatusPill status="DELIVERED" />
        <StatusPill status="CANCELLED" />
        <StatusPill status="ARCHIVED" />
      </>,
    );
    expect(screen.getByText("Delivered")).toHaveClass("bg-tone-success-bg");
    expect(screen.getByText("Cancelled")).toHaveClass("bg-tone-danger-bg");
    expect(screen.getByText("Archived")).toHaveClass("bg-tone-neutral-bg");
  });

  it("does not read unpaid or unsubscribed as a success", () => {
    render(
      <>
        <StatusPill status="UNPAID" />
        <StatusPill status="UNSUBSCRIBED" />
      </>,
    );
    expect(screen.getByText("Unpaid")).toHaveClass("bg-tone-warning-bg");
    expect(screen.getByText("Unsubscribed")).toHaveClass("bg-tone-neutral-bg");
  });
});

describe("the new status kinds", () => {
  it("published: a draft is neutral, a published item a success", () => {
    expect(STATUS_TONES.published).toEqual({ DRAFT: "neutral", PUBLISHED: "success" });
    expect(statusText("published", "DRAFT")).toBe("Draft");
  });

  it("stock: in stock, low and out, in the storefront's tones", () => {
    expect(STATUS_TONES.stock).toEqual({ IN_STOCK: "success", LOW_STOCK: "warning", OUT_OF_STOCK: "danger" });
    expect(["IN_STOCK", "LOW_STOCK", "OUT_OF_STOCK"].map((s) => statusText("stock", s as never))).toEqual([
      "In stock",
      "Low",
      "Out",
    ]);
  });
});

interface Row {
  id: number;
  name: string;
  quantity: number;
}

const ROWS: Row[] = [
  { id: 1, name: "Eggs", quantity: 30 },
  { id: 2, name: "Catfish", quantity: 4 },
];

function renderTable(rows: Row[] = ROWS) {
  return render(
    <AdminTable
      label="Stock levels"
      rows={rows}
      rowKey={(row) => row.id}
      columns={[
        { key: "name", header: "Product", cell: (row) => row.name },
        { key: "quantity", header: "Quantity", cell: (row) => row.quantity, align: "end" },
      ]}
    />,
  );
}

describe("the back office's table (AdminTable)", () => {
  it("is a labelled table with column headers and a row per item", () => {
    const { container } = renderTable();
    const table = screen.getByRole("table", { name: "Stock levels" });
    expect(within(table).getAllByRole("columnheader").map((th) => th.textContent)).toEqual(["Product", "Quantity"]);
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    expect(within(table).getByRole("cell", { name: "Catfish" })).toBeInTheDocument();
    expectTokensOnly(container);
  });

  it("keeps the header in view while the rows scroll", () => {
    renderTable();
    for (const th of screen.getAllByRole("columnheader")) expect(th).toHaveClass("sticky");
  });

  it("on a phone, stacks each row as a card, every value under its column's name", () => {
    renderTable();
    const table = screen.getByRole("table", { name: "Stock levels" });
    // One DOM for both layouts, so nothing is read twice by a screen reader
    // or found twice by a test. Below md, rows become cards and each cell
    // shows its column's name from `data-label`.
    expect(table.className).toMatch(/max-md:block/);
    const cells = within(table).getAllByRole("cell");
    expect(cells.map((td) => td.getAttribute("data-label"))).toEqual(["Product", "Quantity", "Product", "Quantity"]);
    for (const td of cells) expect(td.className).toMatch(/max-md:before:content-\[attr\(data-label\)\]/);
  });

  it("says when there is nothing to list", () => {
    renderTable([]);
    expect(screen.getByText("Nothing here yet.")).toBeInTheDocument();
  });
});

describe("a row that opens on a click (AdminTable onRowClick, BF-3)", () => {
  it("calls back with the row clicked, and marks the row as clickable", async () => {
    const onRowClick = vi.fn();
    render(
      <AdminTable
        label="Stock levels"
        rows={ROWS}
        rowKey={(row) => row.id}
        columns={[{ key: "name", header: "Product", cell: (row) => row.name }]}
        onRowClick={onRowClick}
      />,
    );
    await userEvent.click(screen.getByRole("cell", { name: "Catfish" }));
    expect(onRowClick).toHaveBeenCalledWith(ROWS[1]);
    expect(screen.getByRole("cell", { name: "Catfish" }).closest("tr")).toHaveClass("cursor-pointer");
  });
});

describe("a detail row under a row (AdminTable detail, BF-2)", () => {
  function renderWithDetail(open: number | null) {
    return render(
      <AdminTable
        label="Stock levels"
        rows={ROWS}
        rowKey={(row) => row.id}
        columns={[
          { key: "name", header: "Product", cell: (row) => row.name },
          { key: "quantity", header: "Quantity", cell: (row) => row.quantity, align: "end" },
        ]}
        detail={(row) => (row.id === open ? <form aria-label={`Restock ${row.name}`}>Restock form</form> : null)}
      />,
    );
  }

  it("renders nothing extra while the screen keeps it closed", () => {
    renderWithDetail(null);
    const table = screen.getByRole("table", { name: "Stock levels" });
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    expect(screen.queryByText("Restock form")).not.toBeInTheDocument();
  });

  it("opens a full-width row under its row on a computer", () => {
    const { container } = renderWithDetail(2);
    const table = screen.getByRole("table", { name: "Stock levels" });
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(4);

    // Header, Eggs, Catfish, then Catfish's detail: directly under it.
    expect(rows[2]).toHaveTextContent("Catfish");
    const detail = rows[3]!;
    const cells = within(detail).getAllByRole("cell");
    expect(cells).toHaveLength(1);
    expect(cells[0]).toHaveAttribute("colspan", "2");
    expect(within(cells[0]!).getByRole("form", { name: "Restock Catfish" })).toBeInTheDocument();
    // Not a value under a column's name: no data-label to show on a phone.
    expect(cells[0]).not.toHaveAttribute("data-label");
    expectTokensOnly(container);
  });

  it("is one DOM for both layouts: inside the row's card on a phone", () => {
    renderWithDetail(2);
    // Rendered once, never a second copy for the other layout.
    expect(screen.getAllByText("Restock form")).toHaveLength(1);

    const detail = screen.getByRole("form", { name: "Restock Catfish" }).closest('[role="row"]')!;
    const group = detail.closest('[role="rowgroup"]')!;
    // Below md the row's group is the card, so the detail sits inside it.
    expect(group.className).toMatch(/max-md:block/);
    expect(group.className).toMatch(/max-md:rounded-card/);
    expect(group.className).toMatch(/max-md:shadow-card/);
    expect(detail.className).toMatch(/max-md:block/);
  });

  it("is announced as part of its row's group", () => {
    renderWithDetail(2);
    const detail = screen.getByRole("form", { name: "Restock Catfish" }).closest('[role="row"]')!;
    const group = detail.closest('[role="rowgroup"]') as HTMLElement;

    // The group holds the row and its detail, and nothing else.
    const rows = within(group).getAllByRole("row");
    expect(rows).toHaveLength(2);
    expect(within(rows[0]!).getByRole("cell", { name: "Catfish" })).toBeInTheDocument();
    expect(within(group).queryByRole("cell", { name: "Eggs" })).not.toBeInTheDocument();
    // Named by its row, so a screen reader entering the detail hears whose it is.
    expect(group).toHaveAccessibleName("Catfish");
  });
});

describe("the filter bar", () => {
  it("has a labelled search, the screen's own selects and a clear button when a filter is on", async () => {
    const onSearch = vi.fn();
    const onClear = vi.fn();
    const { container } = render(
      <FilterBar
        search={{ label: "Search orders", value: "", onChange: onSearch }}
        active
        onClear={onClear}
      >
        <label>
          Status
          <select defaultValue="">
            <option value="">All</option>
          </select>
        </label>
      </FilterBar>,
    );
    const search = screen.getByRole("searchbox", { name: "Search orders" });
    await userEvent.type(search, "K");
    expect(onSearch).toHaveBeenCalledWith("K");
    expect(screen.getByRole("combobox", { name: "Status" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(onClear).toHaveBeenCalled();
    expectTokensOnly(container);
  });

  it("hides the clear button when no filter is on", () => {
    render(<FilterBar search={{ label: "Search", value: "", onChange: () => {} }} onClear={() => {}} />);
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();
  });
});

describe("a form section", () => {
  it("is a headed group of fields with its help text", () => {
    const { container } = render(
      <FormSection title="Delivery fees" description="What a customer pays per state.">
        <Field label="Base fee">
          <Input name="fee" />
        </Field>
      </FormSection>,
    );
    const group = screen.getByRole("group", { name: "Delivery fees" });
    expect(group).toHaveAccessibleDescription("What a customer pays per state.");
    expect(within(group).getByRole("textbox", { name: "Base fee" })).toBeInTheDocument();
    expectTokensOnly(container);
  });
});

describe("monthly columns", () => {
  it("are a named region a keyboard can scroll (VR-2)", () => {
    // Twelve months are wider than a phone; axe found the row could not be
    // scrolled from the keyboard (scrollable-region-focusable).
    render(<Columns label="Registrations per month" points={[{ label: "Jan", value: 3 }]} />);
    expect(screen.getByRole("region", { name: "Registrations per month" })).toHaveAttribute("tabindex", "0");
  });
});

describe("figures and panels (Stat, Panel)", () => {
  it("are on the tokens", () => {
    const { container } = render(
      <Panel title="Sales" description="This month.">
        <Stat label="Orders" value={12} hint="Since the 1st" tone="warn" />
        <Stat label="Paid" value="1500.00" money tone="good" />
      </Panel>,
    );
    expect(screen.getByRole("heading", { name: "Sales" })).toBeInTheDocument();
    expectTokensOnly(container);
  });
});
