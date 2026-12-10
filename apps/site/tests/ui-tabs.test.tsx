import { useState } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Tabs, tabPanelProps } from "@/components/ui";

/**
 * Tabs (BF-4): moved from components/account to components/ui, with the
 * arrow-key movement it had. A WAI-ARIA tablist with automatic activation.
 */

const ITEMS = [
  { id: "all", label: "All" },
  { id: "open", label: "Open" },
  { id: "done", label: "Done" },
] as const;

function Harness({ orientation }: { orientation?: "horizontal" | "vertical" }) {
  const [value, setValue] = useState<(typeof ITEMS)[number]["id"]>("all");
  return (
    <>
      <Tabs items={ITEMS} value={value} onChange={setValue} idPrefix="orders" label="Order status" orientation={orientation} />
      <div {...tabPanelProps("orders", value)}>Showing {value}</div>
    </>
  );
}

describe("Tabs", () => {
  it("is a named tablist whose selected tab labels the panel", () => {
    render(<Harness />);
    expect(screen.getByRole("tablist", { name: "Order status" })).toBeInTheDocument();
    const tab = screen.getByRole("tab", { name: "All" });
    expect(tab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "All" })).toHaveTextContent("Showing all");
    expect(tab).toHaveAttribute("aria-controls", "orders-panel");
  });

  it("is one stop in the tab order", () => {
    render(<Harness />);
    expect(screen.getAllByRole("tab").map((tab) => tab.getAttribute("tabindex"))).toEqual(["0", "-1", "-1"]);
  });

  it("moves and selects with the arrow keys, wrapping, and Home and End", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("tab", { name: "All" }));

    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Open" })).toHaveFocus();
    expect(screen.getByRole("tab", { name: "Open" })).toHaveAttribute("aria-selected", "true");

    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Done" })).toHaveFocus();

    await userEvent.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "All" })).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Done" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Showing done");
  });

  it("uses up and down when vertical", async () => {
    render(<Harness orientation="vertical" />);
    await userEvent.click(screen.getByRole("tab", { name: "All" }));
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("tab", { name: "Open" })).toHaveFocus();
    expect(screen.getByRole("tablist")).toHaveAttribute("aria-orientation", "vertical");
  });

  it("gives every tab a 44 px target", () => {
    render(<Harness />);
    for (const tab of screen.getAllByRole("tab")) expect(tab).toHaveClass("min-h-11");
  });
});
