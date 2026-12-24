import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Cart, StoreConfig } from "@kuyash/api/types";

/**
 * The cart drawer and the chat launcher (Phase 7 step 2, SH-7).
 *
 *  * An empty cart offers a next step, "Browse the shop".
 *  * A line says how much more is needed for free delivery, from the store's
 *    own threshold (`/config/`), never a number of our own.
 *  * The chat launcher is hidden while the drawer or any modal is open (D-17),
 *    and it has no green "presence" dot: nobody is present.
 */

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => ({ user: null }) }));
const getStoreConfig = vi.fn();
vi.mock("@kuyash/api/cart", () => ({ getStoreConfig: () => getStoreConfig() }));
Element.prototype.scrollIntoView = vi.fn();

const { useCartStore } = await import("@kuyash/site-kit/store/useCartStore");
const { useCartDrawer } = await import("@/lib/store/useCartDrawer");
const { StoreConfigProvider } = await import("@kuyash/site-kit/contact/StoreConfigContext");
const { CartDrawer } = await import("@/components/cart/CartDrawer");
const { CartButton } = await import("@/components/cart/CartButton");
const { ChatWidget } = await import("@/components/chat/ChatWidget");

const CONFIG = { free_shipping_threshold: "80000.00", cod_enabled: true } as StoreConfig;

function cart(subtotal: string, withItem = true): Cart {
  return {
    id: "c1",
    item_count: withItem ? 2 : 0,
    subtotal,
    updated_at: "2026-12-08T00:00:00Z",
    items: withItem
      ? [
          {
            id: "i1",
            product_slug: "catfish",
            product_name: "Smoked catfish",
            image: null,
            unit: "per kg",
            quantity: 2,
            unit_price: "25000.00",
            line_total: subtotal,
            available_stock: 10,
          },
        ]
      : [],
  };
}

function drawer(config: StoreConfig | null = CONFIG) {
  return render(
    <StoreConfigProvider config={config}>
      <CartDrawer isOpen onClose={() => undefined} />
    </StoreConfigProvider>,
  );
}

beforeEach(() => {
  getStoreConfig.mockResolvedValue(CONFIG);
  useCartDrawer.setState({ isOpen: false });
  useCartStore.setState({ cart: null, isLoading: false, isMutating: false, error: null, load: async () => {} });
});

describe("the cart drawer", () => {
  it("offers a next step when the cart is empty", () => {
    useCartStore.setState({ cart: cart("0.00", false) });
    drawer();

    expect(screen.getByText(/your cart is empty/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse the shop" })).toHaveAttribute("href", "/categories");
  });

  it("says how much more is needed for free delivery, from the store threshold", () => {
    useCartStore.setState({ cart: cart("50000.00") });
    drawer();

    expect(screen.getByText(/add ₦30,000\.00 more for free delivery/i)).toBeInTheDocument();
  });

  it("says which days we deliver, when the store has set them (A4 UX-8)", () => {
    useCartStore.setState({ cart: cart("50000.00") });
    const { unmount } = drawer({ ...CONFIG, delivery_days: "Tuesdays and Fridays" });
    expect(screen.getByText("Delivery days: Tuesdays and Fridays")).toBeInTheDocument();
    unmount();
    drawer({ ...CONFIG, delivery_days: " " });
    expect(screen.queryByText(/delivery days/i)).toBeNull();
  });

  it("says when the cart has reached the threshold", () => {
    useCartStore.setState({ cart: cart("90000.00") });
    drawer();

    expect(screen.getByText(/qualifies for free delivery/i)).toBeInTheDocument();
    expect(screen.queryByText(/more for free delivery/i)).toBeNull();
  });

  it("says nothing about free delivery without the store's threshold", () => {
    useCartStore.setState({ cart: cart("50000.00") });
    drawer(null);

    expect(screen.queryByText(/free delivery/i)).toBeNull();
  });

  it("leads on to checkout and calls it a cart", () => {
    useCartStore.setState({ cart: cart("50000.00") });
    const { container } = drawer();

    expect(screen.getByRole("link", { name: /checkout/i })).toHaveAttribute("href", "/checkout");
    expect(screen.getByRole("dialog", { name: /cart/i })).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/basket/i);
  });
});

describe("the cart button", () => {
  it("announces the count as items in the cart", () => {
    useCartStore.setState({ cart: cart("50000.00") });
    render(<CartButton onClick={() => undefined} />);

    expect(screen.getByRole("button", { name: "Cart, 2 items" })).toBeInTheDocument();
    expect(screen.getByText("2 items in your cart")).toBeInTheDocument();
  });

  // P8-C-6: one is "1 item", never "1 items".
  it("says '1 item', singular, for one item", () => {
    useCartStore.setState({ cart: { ...cart("25000.00"), item_count: 1 } });
    render(<CartButton onClick={() => undefined} />);

    expect(screen.getByRole("button", { name: "Cart, 1 item" })).toBeInTheDocument();
    expect(screen.getByText("1 item in your cart")).toBeInTheDocument();
  });
});

describe("the chat launcher", () => {
  async function renderChat() {
    render(<ChatWidget />);
    await act(async () => {});
  }

  it("has no presence dot", async () => {
    await renderChat();
    const launcher = screen.getByRole("button", { name: /chat with us/i });
    expect(launcher.querySelector(".bg-accent")).toBeNull();
  });

  it("hides while the cart drawer is open", async () => {
    await renderChat();
    expect(screen.getByRole("button", { name: /chat with us/i })).toBeInTheDocument();

    act(() => useCartDrawer.getState().open());
    expect(screen.queryByRole("button", { name: /chat with us/i })).toBeNull();

    act(() => useCartDrawer.getState().close());
    expect(screen.getByRole("button", { name: /chat with us/i })).toBeInTheDocument();
  });

  it("hides while any modal dialog is open", async () => {
    await renderChat();

    const modal = document.createElement("div");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    await act(async () => {
      document.body.appendChild(modal);
    });
    expect(screen.queryByRole("button", { name: /chat with us/i })).toBeNull();

    await act(async () => {
      modal.remove();
    });
    expect(screen.getByRole("button", { name: /chat with us/i })).toBeInTheDocument();
  });

  it("is not hidden by a dialog that is not modal", async () => {
    await renderChat();

    const panel = document.createElement("div");
    panel.setAttribute("role", "dialog");
    await act(async () => {
      document.body.appendChild(panel);
    });
    expect(screen.getByRole("button", { name: /chat with us/i })).toBeInTheDocument();
    panel.remove();
  });
});
