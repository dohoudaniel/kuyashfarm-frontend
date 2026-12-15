import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * The account pages (SH-11): `/profile` and `/saved` on the components.
 *
 * - Each has an h1 in every state, signed out included (D-20): a signed-out
 *   `/profile` had none, and a screen-reader user arriving there confused had
 *   nothing to orient by.
 * - The account sections are a tablist the arrow keys move through.
 * - Statuses read as StatusPill, in sentence case, from the shared map.
 * - Saved items are ProductCards, with the heart still on each.
 * - The password show/hide control is a 44 px target (D-21), on the account
 *   page and on the sign-in and registration forms (AuthShell).
 */

const auth = {
  user: null as Record<string, unknown> | null,
  isAuthenticated: false,
  isLoading: false,
  updateProfile: vi.fn(),
  setAvatar: vi.fn(),
  clearAvatar: vi.fn(),
};
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth }));

vi.mock("@kuyash/api/auth", () => ({
  listAddresses: () => Promise.resolve({ results: [], count: 0 }),
  resendVerification: vi.fn(),
  changePassword: vi.fn(),
  deleteAddress: vi.fn(),
  createAddress: vi.fn(),
}));

const applications = vi.fn();
vi.mock("@kuyash/api/applications", () => ({
  myApplications: () => applications(),
  listStates: () => Promise.resolve([]),
}));
vi.mock("@kuyash/api/academy", () => ({ myRegistrations: () => Promise.resolve([]) }));

const wishlist = vi.fn();
vi.mock("@kuyash/api/wishlist", () => ({ listWishlist: () => wishlist() }));
const store = { saved: new Set<string>(), pending: new Set<string>(), load: vi.fn(), toggle: vi.fn() };
vi.mock("@/lib/store/useWishlistStore", () => ({
  useWishlistStore: (select: (s: typeof store) => unknown) => select(store),
}));

const ProfileClient = (await import("@/app/profile/ProfileClient")).default;
const { SavedClient } = await import("@/app/saved/SavedClient");
const { PasswordToggle } = await import("@kuyash/ui/PasswordToggle");
const { AuthField } = await import("@/components/auth/AuthShell");

const USER = {
  id: "u1",
  email: "ada@example.com",
  full_name: "Ada Obi",
  phone: "",
  avatar: null,
  role: "CUSTOMER",
  account_type: "RETAIL",
  is_email_verified: true,
  gets_bulk_pricing: false,
  is_back_office: false,
  admin_url: null,
  date_joined: "2026-02-10T09:00:00Z",
};

const TOMATOES = {
  id: "w1",
  created_at: "2026-12-01T09:00:00Z",
  product: {
    name: "Roma tomatoes",
    slug: "roma-tomatoes",
    category_slug: "vegetables",
    unit: "per crate",
    unit_price: "4500.00",
    primary_image: null,
    stock_status: "IN_STOCK",
    available_stock: 12,
  },
};

const PEPPERS = {
  ...TOMATOES,
  id: "w2",
  product: { ...TOMATOES.product, name: "Bell peppers", slug: "bell-peppers" },
};

function signIn() {
  auth.user = { ...USER };
  auth.isAuthenticated = true;
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.user = null;
  auth.isAuthenticated = false;
  auth.isLoading = false;
  applications.mockResolvedValue([]);
  wishlist.mockResolvedValue([]);
  store.saved = new Set();
});

describe("/profile", () => {
  it("has an h1 when signed out, and a way to sign in that comes back here", () => {
    render(<ProfileClient />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Your account");
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login?next=/profile");
  });

  it("has an h1 while the session is being checked", () => {
    auth.isLoading = true;
    render(<ProfileClient />);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("has one h1 when signed in: the person's name", async () => {
    signIn();
    render(<ProfileClient />);

    expect(await screen.findByRole("heading", { level: 1, name: "Ada Obi" })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("moves between sections with the arrow keys", async () => {
    signIn();
    render(<ProfileClient />);

    const list = await screen.findByRole("tablist", { name: "Account sections" });
    const tabs = within(list).getAllByRole("tab");
    expect(tabs.map((t) => t.tabIndex)).toEqual(tabs.map((_, i) => (i === 0 ? 0 : -1)));

    tabs[0]!.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(tabs[1]).toHaveFocus();
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", tabs[1]!.id);
    expect(screen.getByRole("heading", { name: "Delivery addresses" })).toBeInTheDocument();
  });

  it("shows an application's status as a pill in sentence case", async () => {
    signIn();
    applications.mockResolvedValue([
      {
        id: "a1",
        business_name: "Obi Foods",
        application_type: "WHOLESALE",
        status: "UNDER_REVIEW",
        computed_tier: null,
        states: [],
        decision_reason: "",
        submitted_at: "2026-11-01T09:00:00Z",
        reviewed_at: null,
      },
    ]);
    render(<ProfileClient />);

    await userEvent.click(await screen.findByRole("tab", { name: /applications/i }));

    expect(await screen.findByText("Under review")).toHaveClass("bg-tone-info-bg");
  });

  it("points an empty address book somewhere useful", async () => {
    signIn();
    render(<ProfileClient />);

    await userEvent.click(await screen.findByRole("tab", { name: /addresses/i }));

    expect(await screen.findByText("No saved addresses yet.")).toBeInTheDocument();
  });
});

describe("/saved", () => {
  it("has an h1 when signed out", () => {
    render(<SavedClient />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/sign in to see your saved items/i);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login?next=/saved");
  });

  it("has an h1 while loading", () => {
    signIn();
    wishlist.mockReturnValue(new Promise(() => {}));
    render(<SavedClient />);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("offers a next step when nothing is saved", async () => {
    signIn();
    render(<SavedClient />);

    expect(await screen.findByText("Nothing saved yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse the shop" })).toHaveAttribute("href", "/categories");
  });

  it("shows each saved product as a product card with its heart", async () => {
    signIn();
    store.saved = new Set(["roma-tomatoes"]);
    wishlist.mockResolvedValue([TOMATOES]);
    render(<SavedClient />);

    const link = await screen.findByRole("link", { name: "Roma tomatoes" });
    expect(link).toHaveAttribute("href", "/shop/vegetables/roma-tomatoes");
    expect(screen.getByRole("button", { name: "Remove Roma tomatoes from saved" })).toBeInTheDocument();
    // The stock badge and the price come from ProductCard.
    expect(screen.getByText("In stock")).toBeInTheDocument();
    expect(screen.getByText(/4,500\.00/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Saved for later" })).toBeInTheDocument();
  });

  // P8-C-11: the heart that had focus leaves with its card. Focus moves to the
  // next saved product's heart, or to the empty page's next step.
  it("moves focus to the next product's heart after removing one", async () => {
    signIn();
    store.saved = new Set(["roma-tomatoes", "bell-peppers"]);
    wishlist.mockResolvedValue([TOMATOES, PEPPERS]);
    const { rerender } = render(<SavedClient />);

    const heart = await screen.findByRole("button", { name: "Remove Roma tomatoes from saved" });
    heart.focus();
    fireEvent.click(heart);
    store.saved = new Set(["bell-peppers"]);
    rerender(<SavedClient />);

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Remove Bell peppers from saved" })).toHaveFocus(),
    );
  });

  it("moves focus to 'Browse the shop' after removing the last one", async () => {
    signIn();
    store.saved = new Set(["roma-tomatoes"]);
    wishlist.mockResolvedValue([TOMATOES]);
    const { rerender } = render(<SavedClient />);

    const heart = await screen.findByRole("button", { name: "Remove Roma tomatoes from saved" });
    heart.focus();
    fireEvent.click(heart);
    store.saved = new Set();
    rerender(<SavedClient />);

    await waitFor(() => expect(screen.getByRole("link", { name: "Browse the shop" })).toHaveFocus());
  });
});

describe("the password toggle (D-21)", () => {
  it("is a 44 px target", () => {
    render(<PasswordToggle visible={false} onToggle={vi.fn()} />);

    const button = screen.getByRole("button", { name: "Show password" });
    expect(button).toHaveClass("h-11", "w-11");
  });

  it("is a 44 px target on the sign-in and registration forms", () => {
    render(<AuthField id="pw" label="Password" type="password" value="" onChange={vi.fn()} />);

    const button = screen.getByRole("button", { name: "Show password" });
    expect(button).toHaveClass("h-11", "w-11");
    // The field leaves room for it, so typed characters never run under it.
    expect(screen.getByLabelText("Password", { selector: "input" })).toHaveClass("pr-11");
  });
});
