import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Cart, CheckoutQuote } from "@kuyash/api/types";

/**
 * What checkout sends to the API (Phase 7 step 2, SH-8 "must not change").
 *
 * Written before the checkout was restyled, and run green against the old
 * page, so the redesign is held to the exact same request: the same body,
 * the same idempotency key on a retry, the same hand-off to Paystack or to
 * the order page.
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

describe("the checkout request", () => {
  it("sends a guest's cash-on-delivery order exactly as before", async () => {
    await fillForm();
    fireEvent.click(screen.getByRole("radio", { name: /Cash on delivery/ }));
    fireEvent.click(screen.getByRole("button", { name: "Place order, pay on delivery" }));

    await waitFor(() => expect(api.placeOrder).toHaveBeenCalledTimes(1));
    expect(api.placeOrder).toHaveBeenCalledWith(
      {
        email: "ada@example.com",
        shipping_address: ADDRESS,
        payment_method: "COD",
        customer_notes: "",
        accept_terms: true,
        expected_total: "17000.00",
      },
      "key-1",
    );
    await waitFor(() => expect(push).toHaveBeenCalledWith("/orders/KF-1?placed=1"));
    expect(api.rememberGuestOrder).toHaveBeenCalledWith("KF-1", "ada@example.com");
    expect(api.startPayment).not.toHaveBeenCalled();
  });

  it("starts a Paystack payment for a card order, as the guest who placed it", async () => {
    await fillForm();
    fireEvent.click(screen.getByRole("button", { name: /with Paystack$/ }));

    await waitFor(() => expect(api.startPayment).toHaveBeenCalledWith("KF-1", "ada@example.com"));
    expect(api.placeOrder.mock.calls[0]![0]).toMatchObject({ payment_method: "PAYSTACK", email: "ada@example.com" });
  });

  it("sends no email for a signed-in customer", async () => {
    auth.value = { user: { email: "chidi@example.com" }, isAuthenticated: true };
    await fillForm();
    fireEvent.click(screen.getByRole("radio", { name: /Cash on delivery/ }));
    fireEvent.click(screen.getByRole("button", { name: "Place order, pay on delivery" }));

    await waitFor(() => expect(api.placeOrder).toHaveBeenCalledTimes(1));
    expect(api.placeOrder.mock.calls[0]![0]).toEqual({
      email: undefined,
      shipping_address: ADDRESS,
      payment_method: "COD",
      customer_notes: "",
      accept_terms: true,
      expected_total: "17000.00",
    });
  });

  it("sends nothing while a field is wrong, and points at the field", async () => {
    render(<CheckoutClient delivery={null} />);
    await screen.findByRole("heading", { name: "Your order" });
    await waitFor(() => expect(screen.getByRole("button", { name: /with Paystack$/ })).toBeEnabled(), {
      timeout: 3000,
    });
    // Submitted directly; the press itself is the P8-C-7 test below.
    fireEvent.submit(screen.getByRole("button", { name: /with Paystack$/ }).closest("form")!);

    expect(api.placeOrder).not.toHaveBeenCalled();
    const name = screen.getByLabelText(/^Recipient name/);
    expect(name).toHaveAttribute("aria-invalid", "true");
    const describedBy = name.getAttribute("aria-describedby") ?? "";
    expect(describedBy).not.toBe("");
    expect(document.getElementById(describedBy.split(" ").at(-1)!)?.textContent).toMatch(/\S/);
    expect(name).toHaveFocus();
  });

  // P8-C-7: the first press on an empty form marks the first empty field. The
  // terms box used to be the only natively `required` control, so the browser
  // held the press back and pointed at it, at the bottom of the page.
  it("marks the first empty field on the first press, not the terms box", async () => {
    render(<CheckoutClient delivery={null} />);
    await screen.findByRole("heading", { name: "Your order" });
    await waitFor(() => expect(screen.getByRole("button", { name: /with Paystack$/ })).toBeEnabled(), {
      timeout: 3000,
    });

    fireEvent.click(screen.getByRole("button", { name: /with Paystack$/ }));

    expect(api.placeOrder).not.toHaveBeenCalled();
    const name = screen.getByLabelText(/^Recipient name/);
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveFocus();
    expect(screen.getByLabelText(/I accept the/)).toHaveAttribute("aria-invalid", "true");
  });
});

describe("a refused card start (P8-C-8)", () => {
  // The refusal went to the banner at the top of the form, a screen above
  // "Pay with Paystack", so the button seemed to do nothing (Phase 8 audit,
  // 11 December 2026).
  const UNAVAILABLE = "Card payment is not available right now. Please try again later.";

  async function refuse(config = { cod_enabled: true, free_shipping_threshold: "80000.00" }) {
    const { ApiError } = await import("@kuyash/api/client");
    api.getStoreConfig.mockResolvedValue(config);
    api.startPayment.mockRejectedValue(new ApiError(UNAVAILABLE, 503));
    await fillForm();
    fireEvent.click(screen.getByRole("button", { name: /with Paystack$/ }));
    return screen.findByRole("alert");
  }

  it("is reported beside the pay button", async () => {
    const alert = await refuse();
    expect(alert).toHaveTextContent(UNAVAILABLE);
    const button = screen.getByRole("button", { name: /with Paystack$/ });
    // In the same box as the button, so it is in view when the button is.
    expect(button.parentElement).toContainElement(alert);
  });

  it("says the order can still be paid in cash on delivery, when that is offered", async () => {
    const alert = await refuse();
    expect(alert).toHaveTextContent(/cash on delivery/i);
  });

  it("does not offer cash on delivery when the farm has it off", async () => {
    const alert = await refuse({ cod_enabled: false, free_shipping_threshold: "80000.00" });
    expect(alert).toHaveTextContent(UNAVAILABLE);
    expect(alert).not.toHaveTextContent(/cash on delivery/i);
  });
});

describe("a state no delivery fee covers (P8-C-1)", () => {
  // With no fee for the state (and none for "everywhere else"), delivery
  // showed "Free" beside "Add ₦10,000 more for free delivery". The owner
  // decided on 14 December 2026 that such a state is refused.
  const NOT_COVERED = { ...QUOTE, shipping_total: "0.00", delivers: false };

  it("asks for a state instead of saying delivery is free", async () => {
    api.getQuote.mockResolvedValue(NOT_COVERED);
    render(<CheckoutClient delivery={null} />);
    await screen.findByRole("heading", { name: "Your order" });

    // The summary's own Delivery line, once the quote is in.
    await waitFor(() => expect(api.getQuote).toHaveBeenCalled());
    const row = (await screen.findByText("Delivery", { selector: "dt" })).parentElement!;
    await waitFor(() => expect(row).toHaveTextContent("Choose a state"));
    expect(row).not.toHaveTextContent("Free");
    expect(row).not.toHaveTextContent(/more for free delivery/);
  });

  it("never offers 'more for free delivery' when delivery is already free", async () => {
    // A fee of ₦0 for the state is free delivery; the hint beside it was
    // nonsense.
    api.getQuote.mockResolvedValue({ ...QUOTE, shipping_total: "0.00", amount_to_free_shipping: "10000.00" });
    render(<CheckoutClient delivery={null} />);
    const row = (await screen.findByText("Delivery", { selector: "dt" })).parentElement!;
    await waitFor(() => expect(row).toHaveTextContent("Free"));
    expect(row).not.toHaveTextContent(/more for free delivery/);
  });

  it("says the chosen state is not delivered to, and sends nothing", async () => {
    api.getQuote.mockResolvedValue(NOT_COVERED);
    await fillForm();

    const state = screen.getByLabelText(/^State/);
    await waitFor(() => expect(state).toHaveAttribute("aria-invalid", "true"));
    expect(screen.getByText("We don't deliver to Lagos yet.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /with Paystack$/ }));
    await act(async () => {});
    expect(api.placeOrder).not.toHaveBeenCalled();
  });
});
