import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { Registration } from "@kuyash/api/academy";

/**
 * Saved and My classes, as designed for the customer area (part F,
 * 16 December 2026).
 *
 * Saved is a list: each product with its price and unit, "Add to cart" (or
 * how many are already in the cart), and Remove; "Add all in stock to cart"
 * at the top. My classes leads with a seat held awaiting payment (pay, or
 * give up the seat), then each confirmed class with its facts, then past
 * classes.
 */

const auth = vi.hoisted(() => ({
  value: { user: { full_name: "Ada Obi", email: "ada@example.com" } as Record<string, unknown> | null, isAuthenticated: true, isLoading: false },
}));
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth.value }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/saved" }));

const api = vi.hoisted(() => ({
  listWishlist: vi.fn(),
  myRegistrations: vi.fn(),
  payForRegistration: vi.fn(),
  cancelRegistration: vi.fn(),
}));
vi.mock("@kuyash/api/wishlist", () => ({ listWishlist: () => api.listWishlist() }));
vi.mock("@kuyash/api/academy", () => ({
  myRegistrations: () => api.myRegistrations(),
  payForRegistration: (...a: unknown[]) => api.payForRegistration(...a),
  cancelRegistration: (...a: unknown[]) => api.cancelRegistration(...a),
}));

const wishlist = vi.hoisted(() => ({
  saved: new Set<string>(),
  pending: new Set<string>(),
  load: vi.fn(),
  toggle: vi.fn(),
}));
vi.mock("@/lib/store/useWishlistStore", () => ({
  useWishlistStore: (select: (s: typeof wishlist) => unknown) => select(wishlist),
}));

const { useCartStore } = await import("@kuyash/site-kit/store/useCartStore");
const { SavedClient } = await import("@/app/saved/SavedClient");
const { DashboardClient } = await import("@/app/academy/dashboard/DashboardClient");

const add = vi.fn();

function product(name: string, slug: string, stock: "IN_STOCK" | "OUT_OF_STOCK" = "IN_STOCK") {
  return {
    id: `w-${slug}`,
    created_at: "2026-12-01T09:00:00Z",
    product: {
      name,
      slug,
      category_slug: "grains",
      unit: "per kg",
      unit_price: "7000.00",
      primary_image: null,
      stock_status: stock,
      available_stock: stock === "IN_STOCK" ? 20 : 0,
    },
  };
}

const RICE = product("Brown rice", "brown-rice");
const PEPPERS = product("Bell peppers", "bell-peppers");
const YAM = product("Yam tubers", "yam", "OUT_OF_STOCK");

function booking(over: Partial<Registration>): Registration {
  return {
    id: over.reference ?? "r1",
    reference: "KFA-261216-BG74",
    class_title: "Layer management",
    class_slug: "layer-management",
    scheduled_date: "2099-12-30T09:00:00+01:00",
    price: "0.00",
    full_name: "Ada Obi",
    email: "ada@example.com",
    phone: "08031234567",
    occupation: "",
    farming_experience: "",
    status: "CONFIRMED",
    registered_at: "2026-12-16T09:00:00Z",
    hold_expires_at: null,
    class_location: "Kuyash Farm, Epe",
    class_duration: "1 day",
    class_format: "IN_PERSON",
    class_level: "BEGINNER",
    class_instructor: "Bisi Agronomist",
    class_program: "Poultry basics",
    class_image: "",
    ...over,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.value = { user: { full_name: "Ada Obi", email: "ada@example.com" }, isAuthenticated: true, isLoading: false };
  wishlist.saved = new Set(["brown-rice", "bell-peppers", "yam"]);
  api.listWishlist.mockResolvedValue([RICE, PEPPERS, YAM]);
  add.mockResolvedValue(true);
  useCartStore.setState({
    cart: {
      id: "c1",
      item_count: 1,
      subtotal: "7000.00",
      updated_at: "2026-12-16T09:00:00Z",
      items: [
        {
          id: "i1",
          product_slug: "brown-rice",
          product_name: "Brown rice",
          image: null,
          unit: "per kg",
          quantity: 1,
          unit_price: "7000.00",
          line_total: "7000.00",
          available_stock: 20,
        },
      ],
    },
    add,
  } as never);
});

describe("Saved, as designed", () => {
  it("lists each saved product with its price, unit and what is in the cart", async () => {
    render(<SavedClient />);
    // The loading state has the same h1, so wait for the list first.
    const list = await screen.findByRole("list", { name: "Saved products" });
    expect(screen.getByRole("heading", { level: 1, name: "Saved for later" })).toBeInTheDocument();
    const rice = within(list).getByRole("listitem", { name: "Brown rice" });
    expect(within(rice).getByText("per kg")).toBeInTheDocument();
    expect(within(rice).getByRole("button", { name: "Add another" })).toBeInTheDocument();
    expect(within(rice).getByText(/1 in your cart/)).toBeInTheDocument();
    const peppers = within(list).getByRole("listitem", { name: "Bell peppers" });
    expect(within(peppers).getByRole("button", { name: "Add to cart" })).toBeInTheDocument();
    expect(screen.getByText("3 products you kept for next time. Prices are today's.")).toBeInTheDocument();
  });

  it("adds one to the cart and says so", async () => {
    render(<SavedClient />);
    const peppers = await screen.findByRole("listitem", { name: "Bell peppers" });
    await userEvent.click(within(peppers).getByRole("button", { name: "Add to cart" }));
    expect(add).toHaveBeenCalledWith("bell-peppers", 1);
    expect(await screen.findByText("Bell peppers added to your cart.")).toBeInTheDocument();
  });

  it("does not offer to add a product that is out of stock", async () => {
    render(<SavedClient />);
    const yam = await screen.findByRole("listitem", { name: "Yam tubers" });
    expect(within(yam).queryByRole("button", { name: /add/i })).toBeNull();
    expect(within(yam).getByText("Sold out")).toBeInTheDocument();
  });

  it("adds everything in stock with one press", async () => {
    render(<SavedClient />);
    await userEvent.click(await screen.findByRole("button", { name: "Add all in stock to cart" }));
    await waitFor(() => expect(add).toHaveBeenCalledTimes(2));
    expect(add).toHaveBeenCalledWith("brown-rice", 1);
    expect(add).toHaveBeenCalledWith("bell-peppers", 1);
    expect(await screen.findByText("Added 2 products to your cart.")).toBeInTheDocument();
  });

  it("removes a product from saved", async () => {
    render(<SavedClient />);
    await userEvent.click(await screen.findByRole("button", { name: "Remove Bell peppers from saved" }));
    expect(wishlist.toggle).toHaveBeenCalledWith("bell-peppers");
  });

  it("points an empty list at the market", async () => {
    wishlist.saved = new Set();
    api.listWishlist.mockResolvedValue([]);
    render(<SavedClient />);
    expect(await screen.findByRole("heading", { name: "Nothing saved yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse the market" })).toHaveAttribute("href", "/shop");
  });
});

describe("My classes, as designed", () => {
  it("leads with a seat held awaiting payment: when it runs out, pay, or give it up", async () => {
    api.myRegistrations.mockResolvedValue([
      booking({
        reference: "KFA-HELD",
        class_title: "Broiler production",
        status: "PENDING_PAYMENT",
        price: "25000.00",
        hold_expires_at: "2099-12-18T16:00:00+01:00",
      }),
    ]);
    api.payForRegistration.mockResolvedValue({ authorization_url: "https://checkout.paystack.com/a", reference: "p", amount: "25000.00" });
    render(<DashboardClient />);

    const held = await screen.findByRole("region", { name: "Broiler production" });
    expect(within(held).getByText("Awaiting payment")).toBeInTheDocument();
    expect(within(held).getByText(/Your seat is held until .* on 18 Dec 2099\. Pay ₦25,000\.00 to keep it/)).toBeInTheDocument();

    await userEvent.click(within(held).getByRole("button", { name: "Pay ₦25,000.00" }));
    expect(api.payForRegistration).toHaveBeenCalledWith("KFA-HELD");
    expect(await within(held).findByRole("button", { name: "Opening Paystack" })).toBeDisabled();
  });

  it("gives up a held seat only after asking", async () => {
    api.myRegistrations.mockResolvedValue([
      booking({ reference: "KFA-HELD", class_title: "Broiler production", status: "PENDING_PAYMENT", price: "25000.00" }),
    ]);
    api.cancelRegistration.mockResolvedValue(booking({ reference: "KFA-HELD", status: "CANCELLED" }));
    render(<DashboardClient />);

    const held = await screen.findByRole("region", { name: "Broiler production" });
    await userEvent.click(within(held).getByRole("button", { name: "Give up the seat" }));
    expect(api.cancelRegistration).not.toHaveBeenCalled();
    const dialog = await screen.findByRole("dialog", { name: "Give up your seat?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Give up the seat" }));
    await waitFor(() => expect(api.cancelRegistration).toHaveBeenCalledWith("KFA-HELD"));
  });

  it("shows a confirmed class with its facts, its details and the place to show at the gate", async () => {
    api.myRegistrations.mockResolvedValue([booking({})]);
    render(<DashboardClient />);

    expect(await screen.findByRole("heading", { level: 1, name: "My classes" })).toBeInTheDocument();
    const card = screen.getByRole("region", { name: "Layer management" });
    expect(within(card).getByText("Confirmed")).toBeInTheDocument();
    expect(within(card).getByText("Poultry basics")).toBeInTheDocument();
    const facts = Object.fromEntries(
      within(card).getAllByRole("term").map((term) => [term.textContent, term.nextElementSibling?.textContent]),
    );
    expect(facts).toMatchObject({
      Where: "Kuyash Farm, Epe",
      Format: "In person",
      Level: "Beginner",
      Teacher: "Bisi Agronomist",
      Fee: "Free",
    });
    expect(facts.When).toMatch(/30 Dec 2099, .*1 day/);
    expect(within(card).getByRole("link", { name: "See class details" })).toHaveAttribute("href", "/academy/classes/layer-management");
    expect(within(card).getByRole("link", { name: "KFA-261216-BG74" })).toHaveAttribute("href", "/academy/registrations/KFA-261216-BG74");
    expect(within(card).getByText(/at the gate/)).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Cancel my place" })).toBeInTheDocument();
  });

  it("says nothing is booked, with a way to find a class", async () => {
    api.myRegistrations.mockResolvedValue([]);
    render(<DashboardClient />);
    expect(await screen.findByRole("heading", { name: "No classes booked" })).toBeInTheDocument();
    for (const link of screen.getAllByRole("link", { name: "Find a class" })) {
      expect(link).toHaveAttribute("href", "/academy#classes");
    }
  });

  // It said nothing about the money, so a paid student could lose it unwarned (A4 BIZ-1).
  it.each([
    [3, /₦25,000.* will be refunded in full/],
    [-1, /less than 48 hours away, so your payment will not be refunded/],
  ])("says before cancelling what happens to the money (%i hours left to be refunded)", async (hours, words) => {
    api.myRegistrations.mockResolvedValue([
      booking({
        status: "CONFIRMED",
        amount_paid: "25000.00",
        refund_until: new Date(Date.now() + hours * 3_600_000).toISOString(),
      }),
    ]);
    render(<DashboardClient />);
    await userEvent.click(await screen.findByRole("button", { name: "Cancel my place" }));

    expect(await screen.findByRole("dialog")).toHaveTextContent(words);
  });

  it("lists past and cancelled classes under Past classes", async () => {
    api.myRegistrations.mockResolvedValue([
      booking({ reference: "OLD-1", class_title: "Fish farming", status: "ATTENDED", scheduled_date: "2026-01-10T09:00:00+01:00" }),
      booking({ reference: "OFF-1", class_title: "Snail farming", status: "CANCELLED", scheduled_date: "2099-02-10T09:00:00+01:00" }),
    ]);
    render(<DashboardClient />);
    const past = await screen.findByRole("region", { name: "Past classes" });
    expect(within(past).getByText("Fish farming")).toBeInTheDocument();
    expect(within(past).getByText("Snail farming")).toBeInTheDocument();
    expect(within(past).getByText("Attended")).toBeInTheDocument();
  });
});

describe("Saved and My classes in the customer area", () => {
  it("sit in the shell when signed in", async () => {
    const { chromeFor } = await import("@/components/layout/chrome");
    expect(chromeFor("/saved", "in")).toBe("customer");
    expect(chromeFor("/academy/dashboard", "in")).toBe("customer");
    expect(chromeFor("/academy", "in")).toBe("public");
    expect(chromeFor("/saved", "out")).toBe("public");
  });
});
