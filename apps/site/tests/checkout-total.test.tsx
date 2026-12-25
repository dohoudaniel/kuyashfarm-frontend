import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { NetworkError } from "@kuyash/api/client";
import type { Cart, CheckoutQuote } from "@kuyash/api/types";

/**
 * The total at checkout is the total of what is on the screen (A4).
 *
 * FE-9: Lagos's slow answer arrived after Borno's and replaced it, so the
 * button said ₦17,000 for an order that cost ₦45,000.
 * FE-11: one failed answer left "Calculating…" for ever and Pay switched off,
 * and offline nothing said why.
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

/** Delivery to Borno costs more, as in the audit. */
const BORNO: CheckoutQuote = { ...QUOTE, shipping_total: "30000.00", grand_total: "45000.00" };

const button = () => screen.getByRole("button", { name: /Place order|with Paystack/ });
const summary = () => screen.getByRole("heading", { name: "Your order" }).closest("aside")!;
const settle = (ms = 400) => act(async () => void (await new Promise((resolve) => setTimeout(resolve, ms))));

async function open() {
  render(<CheckoutClient delivery={null} />);
  await screen.findByRole("heading", { name: "Your order" });
  await act(async () => {});
}

describe("a slow answer for the state chosen before (FE-9)", () => {
  beforeEach(() => {
    api.listStates.mockResolvedValue([{ name: "Lagos" }, { name: "Borno" }]);
  });

  it("does not replace the total of the state on the screen", async () => {
    let answerLagos: (quote: CheckoutQuote) => void = () => {};
    api.getQuote.mockImplementation((state: string) =>
      state === "Lagos"
        ? new Promise<CheckoutQuote>((resolve) => (answerLagos = resolve))
        : Promise.resolve(state === "Borno" ? BORNO : QUOTE),
    );
    await open();
    fill(/^State/, "Lagos");
    await waitFor(() => expect(api.getQuote).toHaveBeenCalledWith("Lagos", "key-1"));
    fill(/^State/, "Borno");
    await waitFor(() => expect(button()).toHaveTextContent("45,000"), { timeout: 3000 });

    await act(async () => answerLagos(QUOTE));

    expect(button()).toHaveTextContent("45,000");
    expect(button()).toBeEnabled();
  });

  it("does not put a slow failure over a good total either", async () => {
    let failLagos: (error: Error) => void = () => {};
    api.getQuote.mockImplementation((state: string) =>
      state === "Lagos"
        ? new Promise<CheckoutQuote>((_, reject) => (failLagos = reject))
        : Promise.resolve(BORNO),
    );
    await open();
    fill(/^State/, "Lagos");
    await waitFor(() => expect(api.getQuote).toHaveBeenCalledWith("Lagos", "key-1"));
    fill(/^State/, "Borno");
    await waitFor(() => expect(button()).toHaveTextContent("45,000"), { timeout: 3000 });

    await act(async () => failLagos(new NetworkError()));

    expect(button()).toBeEnabled();
    expect(within(summary()).queryByRole("alert")).toBeNull();
  });

  it("does not offer the old state's total while the new one is worked out", async () => {
    api.getQuote.mockImplementation((state: string) =>
      state === "Borno" ? new Promise<CheckoutQuote>(() => {}) : Promise.resolve(QUOTE),
    );
    await open();
    fill(/^State/, "Lagos");
    await waitFor(() => expect(button()).toBeEnabled(), { timeout: 3000 });
    await settle();

    fill(/^State/, "Borno");

    // At once, not only when the request goes out.
    expect(button()).toBeDisabled();
    expect(button()).not.toHaveTextContent("17,000");
    expect(summary()).toHaveTextContent("Calculating…");
  });
});

describe("a total that could not be worked out (FE-11)", () => {
  it("says so beside the button and tries again", async () => {
    api.getQuote.mockRejectedValue(new NetworkError());
    await open();

    const alert = await within(summary()).findByRole("alert", {}, { timeout: 3000 });
    expect(alert).toHaveTextContent(/could not work out the total/i);
    expect(alert).toHaveTextContent("Could not reach the server. Check your connection.");
    expect(screen.queryByText("Calculating…")).toBeNull();
    expect(button()).toBeDisabled();

    api.getQuote.mockResolvedValue(QUOTE);
    fireEvent.click(within(summary()).getByRole("button", { name: "Try again" }));

    await waitFor(() => expect(button()).toBeEnabled());
    expect(button()).toHaveTextContent("17,000");
    expect(within(summary()).queryByRole("alert")).toBeNull();
    // Trying again must not send the form.
    expect(api.placeOrder).not.toHaveBeenCalled();
  });

  it("gives the API's reason, whatever kind of refusal it was", async () => {
    const { ApiError } = await import("@kuyash/api/client");
    api.getQuote.mockRejectedValue(new ApiError("Your cart is empty.", 400));
    await open();
    const alert = await within(summary()).findByRole("alert", {}, { timeout: 3000 });
    expect(alert).toHaveTextContent("Your cart is empty.");
  });

  it("is forgotten when another state is chosen", async () => {
    api.listStates.mockResolvedValue([{ name: "Lagos" }, { name: "Borno" }]);
    api.getQuote.mockRejectedValueOnce(new NetworkError()).mockResolvedValue(BORNO);
    await open();
    await within(summary()).findByRole("alert", {}, { timeout: 3000 });

    fill(/^State/, "Borno");

    await waitFor(() => expect(button()).toBeEnabled(), { timeout: 3000 });
    expect(within(summary()).queryByRole("alert")).toBeNull();
  });
});
