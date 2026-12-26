/**
 * Dialogs and the keyboard (A4 UX-9; WCAG 2.4.3). Five of them left focus on
 * the page behind, where the first Tab went too, and four ignored Escape.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { abilitiesOf } from "./accounts";

vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ isAuthenticated: true, user: { email: "admin@example.com", role: "ADMIN", abilities: abilitiesOf("ADMIN") } }),
}));
const admin = vi.hoisted(() => ({
  listLedger: vi.fn(), checkLedger: vi.fn(), refundOrder: vi.fn(),
}));
vi.mock("@kuyash/api/admin", async (original) => ({ ...(await original<object>()), ...admin }));

const { useCartStore } = await import("@kuyash/site-kit/store/useCartStore");
const { CartDrawer } = await import("@/components/cart/CartDrawer");
const { RefundDialog } = await import("@kuyash/backoffice/orders/RefundDialog");
const { ShipmentDialog } = await import("@kuyash/backoffice/orders/ShipmentDialog");
const { ConfirmDialog } = await import("@kuyash/ui/ConfirmDialog");
const { LedgerPanel } = await import("@kuyash/backoffice/inventory/LedgerPanel");

const ORDER = { order_number: "KF-20261225-00001", grand_total: "9000.00" };
const ROW = {
  id: "inv-1", product_name: "Tomatoes", product_slug: "tomatoes", sku: "VEG-1", quantity_on_hand: 40,
  quantity_reserved: 3, quantity_available: 37, low_stock_threshold: 10, stock_status: "IN_STOCK",
};
const line = (id: string, product_name: string) => ({
  id, product_slug: id, product_name, image: null, unit: "per kg", quantity: 2, unit_price: "2500.00",
  line_total: "5000.00", available_stock: 10,
});

beforeEach(() => {
  admin.listLedger.mockResolvedValue({ results: [], count: 0, next: null });
  admin.checkLedger.mockResolvedValue({ balanced: true });
  useCartStore.setState({
    cart: { id: "c1", item_count: 4, subtotal: "10000.00", updated_at: "", items: [line("catfish", "Smoked catfish"), line("eggs", "Fresh eggs")] } as never,
    load: vi.fn(async () => {}) as never,
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

/** A page with the button that opens the dialog, and something behind it. */
function Page({ children }: { children: (open: boolean, close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open it</button>
      <button>Behind</button>
      {children(open, () => setOpen(false))}
    </>
  );
}

describe.each<[string, (open: boolean, close: () => void) => ReactNode]>([
  ["cart", (open, close) => <CartDrawer isOpen={open} onClose={close} />],
  ["refund", (open, close) => open && <RefundDialog order={ORDER} onDone={vi.fn()} onCancel={close} />],
  ["shipment", (open, close) => open && <ShipmentDialog order={ORDER} onDone={vi.fn()} onCancel={close} />],
  ["stock history", (open, close) => open && <LedgerPanel row={ROW} onClose={close} />],
])("the %s dialog", (_name, dialog) => {
  it("takes focus, keeps Tab inside, and gives focus back on Escape", async () => {
    render(<Page>{dialog}</Page>);
    const opener = screen.getByRole("button", { name: "Open it" });
    await userEvent.click(opener);
    const panel = await screen.findByRole("dialog");
    expect(panel).toContainElement(document.activeElement as HTMLElement);

    await userEvent.tab({ shift: true });
    expect(panel).toContainElement(document.activeElement as HTMLElement);
    await userEvent.tab();
    expect(panel).toContainElement(document.activeElement as HTMLElement);

    // Pressing a button that is then disabled leaves focus on the page.
    (document.activeElement as HTMLElement).blur();
    await userEvent.tab();
    expect(panel).toContainElement(document.activeElement as HTMLElement);

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(opener).toHaveFocus();
  });
});

it("Escape closes only the dialog on top", async () => {
  const closePanel = vi.fn();
  const cancel = vi.fn();
  render(
    <>
      <LedgerPanel row={ROW} onClose={closePanel} />
      <ConfirmDialog open title="Sure?" confirmLabel="Yes" onConfirm={vi.fn()} onCancel={cancel} />
    </>,
  );
  await userEvent.keyboard("{Escape}");
  expect(cancel).toHaveBeenCalledOnce();
  expect(closePanel).not.toHaveBeenCalled();
});

it("a refund on its way is not closed by Escape", async () => {
  admin.refundOrder.mockReturnValue(new Promise(() => {}));
  const onCancel = vi.fn();
  render(<RefundDialog order={ORDER} onDone={vi.fn()} onCancel={onCancel} />);
  fireEvent.change(screen.getByLabelText(/reason/i), { target: { value: "Damaged" } });
  await userEvent.click(screen.getByRole("button", { name: /refund/i }));
  await userEvent.keyboard("{Escape}");
  expect(onCancel).not.toHaveBeenCalled();
});

it("the cart's plus and minus buttons say which product", () => {
  render(<CartDrawer isOpen onClose={vi.fn()} />);
  for (const name of ["Smoked catfish", "Fresh eggs"]) {
    expect(screen.getByRole("button", { name: `Increase quantity of ${name}` })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: `Decrease quantity of ${name}` })).toBeInTheDocument();
  }
});
