import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@kuyash/api/client";
import type { Cart, CheckoutQuote } from "@kuyash/api/types";

/**
 * What the customer agreed to is what is ordered (A4).
 *
 * FE-10: a price edited during checkout was charged without a word. The page
 * sends the total it showed; when the API answers `total_changed`, it shows
 * the new one and waits for another press.
 * FE-12: details corrected after the payment did not start were dropped.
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

const ADDRESS = {
  recipient_name: "Adaeze Okonkwo",
  street: "14 Ikorodu Road",
  city: "Lagos",
  state: "Lagos",
  postal_code: "",
  country: "NG",
  phone: "08031234567",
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

const BORNO: CheckoutQuote = { ...QUOTE, shipping_total: "30000.00", grand_total: "45000.00" };
const DEARER: CheckoutQuote = { ...QUOTE, subtotal: "19000.00", grand_total: "21000.00" };

const button = () => screen.getByRole("button", { name: /Place order|with Paystack/ });
const press = () => fireEvent.click(button());
const cash = () => fireEvent.click(screen.getByRole("radio", { name: /Cash on delivery/ }));
const sent = (call: number) => api.placeOrder.mock.calls[call]![0];

describe("a total that changed since it was shown (FE-10)", () => {
  const CHANGED = "The total is now ₦21,000.00, not ₦17,000.00. Check it, then press the button again.";

  it("sends the total on the screen", async () => {
    await fillForm();
    press();
    await waitFor(() => expect(api.placeOrder).toHaveBeenCalledTimes(1));
    expect(sent(0)).toMatchObject({ expected_total: "17000.00" });
  });

  it("shows the new total and orders only on the next press", async () => {
    await fillForm();
    cash();
    api.placeOrder.mockRejectedValueOnce(new ApiError(CHANGED, 409, {}, "total_changed"));
    api.getQuote.mockResolvedValue(DEARER);
    press();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(CHANGED);
    // Beside the button, where the customer is looking.
    expect(button().parentElement).toContainElement(alert);
    await waitFor(() => expect(button()).toBeEnabled());
    expect(screen.getByText("Total").parentElement).toHaveTextContent("21,000");
    expect(push).not.toHaveBeenCalled();
    expect(api.placeOrder).toHaveBeenCalledTimes(1);

    press();
    await waitFor(() => expect(push).toHaveBeenCalledWith("/orders/KF-1?placed=1"));
    expect(sent(1)).toMatchObject({ expected_total: "21000.00" });
    expect(api.placeOrder.mock.calls[1]![1]).toBe("key-1");
  });
});

describe("details corrected after the payment did not start (FE-12)", () => {
  beforeEach(() => {
    api.listStates.mockResolvedValue([{ name: "Lagos" }, { name: "Borno" }]);
    api.getQuote.mockImplementation((state: string) => Promise.resolve(state === "Borno" ? BORNO : QUOTE));
    api.startPayment.mockRejectedValueOnce(new ApiError("Card payment is not available right now.", 503));
  });

  /** The first press: the order is stored, its payment does not start. */
  async function failedStart() {
    await fillForm();
    press();
    await screen.findByText(/Card payment is not available right now/);
    api.getQuote.mockClear();
  }

  it("prices the placed order for the new state before it is paid", async () => {
    await failedStart();
    fill(/^State/, "Borno");

    await waitFor(() => expect(button()).toHaveTextContent("45,000"), { timeout: 3000 });
    // The basket is empty by now: the key says which order is meant. It is
    // always sent, so this works too when the first answer never arrived.
    expect(api.getQuote).toHaveBeenCalledWith("Borno", "key-1");

    press();
    await waitFor(() => expect(api.placeOrder).toHaveBeenCalledTimes(2));
    expect(sent(1)).toMatchObject({
      expected_total: "45000.00",
      shipping_address: { ...ADDRESS, state: "Borno" },
    });
  });

  it("goes back to the order's own total with its own state", async () => {
    await failedStart();
    fill(/^State/, "Borno");
    await waitFor(() => expect(button()).toHaveTextContent("45,000"), { timeout: 3000 });
    fill(/^State/, "Lagos");
    await waitFor(() => expect(button()).toHaveTextContent("17,000"), { timeout: 3000 });
  });

  it("opens the order when it could not take the new details", async () => {
    await failedStart();
    api.placeOrder.mockResolvedValue({ order_number: "KF-1", email: "ada@example.com", details_kept: true });
    api.startPayment.mockClear();
    api.rememberGuestOrder.mockClear();
    fill(/^Street address/, "7 Bourdillon Road");
    fill(/^Email/, "ada.o@example.com");
    press();

    await waitFor(() => expect(push).toHaveBeenCalledWith("/orders/KF-1?details=kept"));
    // No payment is started for an order that goes somewhere else.
    expect(api.startPayment).not.toHaveBeenCalled();
    // The order still answers to the email it was placed with.
    expect(api.rememberGuestOrder).toHaveBeenLastCalledWith("KF-1", "ada@example.com");
  });
});
