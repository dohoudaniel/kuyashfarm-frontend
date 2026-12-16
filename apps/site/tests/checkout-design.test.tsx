import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Cart, CheckoutQuote } from "@kuyash/api/types";

/**
 * Checkout, as designed for the customer area (part D, 16 December 2026):
 * the payment choice as two radio cards, a summary button that names the
 * method and the amount, a "Delivering to" card for a saved address, and a
 * "Taking you to Paystack" state between placing the order and leaving.
 */

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/checkout" }));

const api = vi.hoisted(() => ({
  getQuote: vi.fn(),
  getStoreConfig: vi.fn(),
  placeOrder: vi.fn(),
  startPayment: vi.fn(),
  rememberGuestOrder: vi.fn(),
  listStates: vi.fn(),
  listAddresses: vi.fn(),
}));
vi.mock("@kuyash/api/cart", () => ({
  getQuote: (...a: unknown[]) => api.getQuote(...a),
  getStoreConfig: () => api.getStoreConfig(),
  placeOrder: (...a: unknown[]) => api.placeOrder(...a),
}));
vi.mock("@kuyash/api/orders", () => ({ startPayment: (...a: unknown[]) => api.startPayment(...a) }));
vi.mock("@kuyash/api/guest-order", () => ({ rememberGuestOrder: (...a: unknown[]) => api.rememberGuestOrder(...a) }));
vi.mock("@kuyash/api/applications", () => ({ listStates: () => api.listStates() }));
vi.mock("@kuyash/api/auth", () => ({ listAddresses: () => api.listAddresses() }));
vi.mock("@kuyash/api/uuid", () => ({ randomUUID: () => "key-1" }));

const auth = vi.hoisted(() => ({ value: { user: null as null | { email: string }, isAuthenticated: false } }));
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth.value }));

const { useCartStore } = await import("@kuyash/site-kit/store/useCartStore");
const CheckoutClient = (await import("@/app/checkout/CheckoutClient")).default;

const CART: Cart = {
  id: "c1",
  item_count: 2,
  subtotal: "15000.00",
  updated_at: "2026-12-08T00:00:00Z",
  items: [
    {
      id: "i1",
      product_slug: "tomatoes",
      product_name: "Tomatoes",
      image: "https://api.example.invalid/media/tomatoes.jpg",
      unit: "per basket",
      quantity: 2,
      unit_price: "7500.00",
      line_total: "15000.00",
      available_stock: 5,
    },
  ],
};

const QUOTE: CheckoutQuote = {
  lines: [
    {
      product_slug: "tomatoes",
      product_name: "Tomatoes",
      quantity: 2,
      unit_price: "7500.00",
      line_total: "15000.00",
      retail_unit_price: "7500.00",
    },
  ],
  subtotal: "15000.00",
  discount_total: "0.00",
  shipping_total: "2000.00",
  tax_total: "0.00",
  tax_rate: "0.0000",
  grand_total: "17000.00",
  currency: "NGN",
  free_shipping_threshold: "80000.00",
  amount_to_free_shipping: "65000.00",
  delivers: true,
};

function fill(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

async function fillForm() {
  render(<CheckoutClient delivery={null} />);
  await screen.findByRole("heading", { name: "Your order" });
  await act(async () => {});

  fill(/^Recipient name/, "Adaeze Okonkwo");
  if (!auth.value.isAuthenticated) fill(/^Email/, "ada@example.com");
  fill(/^Street address/, "14 Ikorodu Road");
  fill(/^City/, "Lagos");
  fill(/^State/, "Lagos");
  fill(/^Phone/, "08031234567");
  fireEvent.click(screen.getByLabelText(/I accept the/));
  // The quote is debounced by 300 ms; the submit button waits for it.
  await waitFor(() => expect(screen.getByRole("button", { name: /Place order|with Paystack/ })).toBeEnabled(), {
    timeout: 3000,
  });
}

const SAVED = {
  id: "a1",
  label: "Home",
  recipient_name: "Adaeze Okonkwo",
  street: "14 Ikorodu Road",
  city: "Lagos",
  state: "Lagos",
  postal_code: "",
  country: "NG",
  phone: "08031234567",
  is_default: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  auth.value = { user: null, isAuthenticated: false };
  useCartStore.setState({ cart: CART, isLoading: false, error: null, load: async () => {} });
  api.getQuote.mockResolvedValue(QUOTE);
  api.getStoreConfig.mockResolvedValue({ cod_enabled: true, free_shipping_threshold: "80000.00" });
  api.listStates.mockResolvedValue([{ name: "Lagos" }, { name: "Nasarawa" }]);
  api.listAddresses.mockResolvedValue({ results: [] });
  api.placeOrder.mockResolvedValue({ order_number: "KF-1" });
  api.startPayment.mockResolvedValue({ authorization_url: "https://checkout.paystack.com/x" });
});

describe("checkout, as designed", () => {
  it("is called Check out and says what the two steps are", async () => {
    render(<CheckoutClient delivery={null} />);
    expect(await screen.findByRole("heading", { level: 1, name: "Check out" })).toBeInTheDocument();
    expect(screen.getByText("Two steps: where it goes, then how you pay.")).toBeInTheDocument();
  });

  it("offers the payment methods as radio cards", async () => {
    render(<CheckoutClient delivery={null} />);
    const group = await screen.findByRole("radiogroup", { name: "How you pay" });
    const online = within(group).getByRole("radio", { name: /Pay online now/ });
    await waitFor(() => expect(within(group).getByRole("radio", { name: /Cash on delivery/ })).toBeInTheDocument());
    expect(online).toBeChecked();
    expect(screen.getByText(/We never see your card/)).toBeInTheDocument();

    fireEvent.click(within(group).getByRole("radio", { name: /Cash on delivery/ }));
    expect(within(group).getByRole("radio", { name: /Cash on delivery/ })).toBeChecked();
    expect(online).not.toBeChecked();
  });

  it("names the method and the amount on the main button", async () => {
    await fillForm();
    expect(screen.getByRole("button", { name: "Pay ₦17,000.00 with Paystack" })).toBeEnabled();
    fireEvent.click(screen.getByRole("radio", { name: /Cash on delivery/ }));
    expect(screen.getByRole("button", { name: "Place order, pay on delivery" })).toBeEnabled();
    expect(screen.getByText(/Have ₦17,000.00 ready in cash/)).toBeInTheDocument();
  });

  it("says Taking you to Paystack, with a way through, before it leaves", async () => {
    await fillForm();
    fireEvent.click(screen.getByRole("button", { name: /with Paystack/ }));
    expect(await screen.findByRole("heading", { name: "Taking you to Paystack" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open Paystack" })).toHaveAttribute(
      "href",
      "https://checkout.paystack.com/x",
    );
  });

  it("shows a saved address as a card, and the form only after Change", async () => {
    auth.value = { user: { email: "ada@example.com" }, isAuthenticated: true };
    api.listAddresses.mockResolvedValue({ results: [SAVED] });
    render(<CheckoutClient delivery={null} />);
    const card = await screen.findByRole("region", { name: "Delivering to Home" });
    expect(within(card).getByText(/14 Ikorodu Road, Lagos, Lagos/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Street address/)).toBeNull();

    fireEvent.click(within(card).getByRole("button", { name: "Change" }));
    expect(screen.getByLabelText(/^Street address/)).toHaveValue("14 Ikorodu Road");
  });
});

describe("checkout in the customer area", () => {
  it("sits in the shell when signed in, and not its confirmation's children", async () => {
    const { chromeFor } = await import("@/components/layout/chrome");
    expect(chromeFor("/checkout", "in")).toBe("customer");
    expect(chromeFor("/checkout/confirm", "in")).toBe("customer");
    expect(chromeFor("/checkout", "out")).toBe("public");
  });
});
