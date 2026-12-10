import { expect } from "vitest";
import { screen, within } from "@testing-library/react";

/**
 * A back-office list is on `AdminTable` (BF-3, `product-docs/16_FINDINGS_SPEC.md`):
 * a named table with these column headers, every value carrying its
 * column's name for the phone card, each row a card below md, and no
 * minimum width that makes a phone scroll the table sideways.
 */
export async function expectOnAdminTable(name: string | RegExp, headers: string[]) {
  const table = await screen.findByRole("table", { name });
  expect(within(table).getAllByRole("columnheader").map((th) => th.textContent)).toEqual(headers);
  expect(table.className).toMatch(/max-md:block/);
  expect(table.className).not.toMatch(/min-w-/);

  const cells = within(table)
    .getAllByRole("cell")
    .filter((cell) => !cell.hasAttribute("colspan"));
  expect(cells.length).toBeGreaterThan(0);
  for (const cell of cells) {
    expect(headers).toContain(cell.getAttribute("data-label"));
    expect(cell.className).toMatch(/max-md:before:content-\[attr\(data-label\)\]/);
  }

  // The card is the row, or the row's group when the table has a detail row.
  const row = cells[0]!.closest('[role="row"]') as HTMLElement;
  const card = row.className.includes("max-md:shadow-card")
    ? row
    : (row.closest('[role="rowgroup"]') as HTMLElement);
  expect(card.className).toMatch(/max-md:shadow-card/);
  return table;
}
