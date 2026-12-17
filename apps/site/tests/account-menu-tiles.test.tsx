import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * The public header's account menu as a tile grid (owner, 17 December 2026):
 * who is signed in, four tiles (Orders with how many wait for payment, Saved,
 * My classes, Profile), then "Go to your account" and "Sign out". The names
 * and addresses are the customer area's own.
 */

const listOrders = vi.fn();
vi.mock("@kuyash/api/orders", () => ({ listOrders: (...args: unknown[]) => listOrders(...args) }));
vi.mock("@kuyash/auth/destination", () => ({
  backOfficeHref: (user: { admin_url?: string }) => user.admin_url ?? null,
  configuredAppUrls: () => ({}),
}));

const { NavUserMenu } = await import("@/components/layout/navbar/NavUserMenu");

const customer = { full_name: "Chioma Customer", email: "chioma@example.com", account_type: "RETAIL" };
const onLogout = vi.fn();

function open(user: object = customer, isBackOffice = false) {
  render(<NavUserMenu user={user as never} isBackOffice={isBackOffice} onLogout={onLogout} />);
  return userEvent.click(screen.getByRole("button", { name: /Chioma/ }));
}

beforeEach(() => {
  vi.clearAllMocks();
  listOrders.mockResolvedValue({ results: [] });
});

describe("the account menu", () => {
  it("shows who is signed in and their account type", async () => {
    await open();
    expect(screen.getByText("Chioma Customer")).toBeInTheDocument();
    expect(screen.getByText("Retail account")).toBeInTheDocument();
  });

  it("offers four tiles with the customer area's names and addresses", async () => {
    await open();
    const tiles = within(screen.getByRole("navigation", { name: "Your account" })).getAllByRole("link");
    expect(tiles.map((tile) => [tile.textContent, tile.getAttribute("href")])).toEqual([
      ["Orders", "/orders"],
      ["Saved", "/saved"],
      ["My classes", "/academy/dashboard"],
      ["Profile", "/profile"],
    ]);
    expect(screen.queryByText(/Academy dashboard/)).not.toBeInTheDocument();
  });

  // Owner, 17 December 2026: "I love this, but let's not use a card." The
  // grid stays; each place is an icon and a name on the menu itself, with no
  // border or fill of its own until hover or focus.
  it("sets the four places straight on the menu, not as cards", async () => {
    await open();
    const tiles = within(screen.getByRole("navigation", { name: "Your account" })).getAllByRole("link");
    for (const tile of tiles) {
      expect(tile.className).not.toMatch(/(^|\s)border(\s|-)/);
      expect(tile.className).not.toMatch(/(^|\s)bg-/);
    }
  });

  it("counts the orders waiting for payment on the Orders tile", async () => {
    const order = (payment_method: string) => ({ status: "PENDING", payment_status: "UNPAID", payment_method });
    listOrders.mockResolvedValue({ results: [order("PAYSTACK"), order("PAYSTACK"), order("COD")] });
    await open();
    expect(await screen.findByRole("link", { name: "Orders, 2 waiting for payment" })).toHaveTextContent("2 to pay");
    expect(listOrders).toHaveBeenCalledTimes(1);
  });

  it("asks for the count only once, not on every opening", async () => {
    await open();
    const toggle = screen.getByRole("button", { name: /Chioma/ });
    await userEvent.click(toggle);
    await userEvent.click(toggle);
    expect(listOrders).toHaveBeenCalledTimes(1);
  });

  it("leads into the customer area and out of the account", async () => {
    await open();
    expect(screen.getByRole("link", { name: /go to your account/i })).toHaveAttribute("href", "/account");
    await userEvent.click(screen.getByRole("button", { name: /sign out/i }));
    expect(onLogout).toHaveBeenCalled();
  });

  it("asks a retail customer about business buying, and not a business account", async () => {
    await open();
    expect(screen.getByRole("link", { name: /buying for a business/i })).toHaveAttribute("href", "/profile#business");
  });

  it("does not ask a verified distributor about business buying", async () => {
    await open({ ...customer, account_type: "DISTRIBUTOR_VERIFIED" });
    expect(screen.queryByRole("link", { name: /buying for a business/i })).not.toBeInTheDocument();
    expect(screen.getByText("Distributor account")).toBeInTheDocument();
  });

  it("shows the back office only to staff", async () => {
    await open({ ...customer, admin_url: "/admin" }, true);
    expect(screen.getByRole("link", { name: /back office/i })).toHaveAttribute("href", "/admin");
  });

  it("is a disclosure of links, not an ARIA menu, and Escape closes it onto its button", async () => {
    await open();
    const toggle = screen.getByRole("button", { name: /Chioma/ });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle).not.toHaveAttribute("aria-haspopup");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(toggle).toHaveAttribute("aria-expanded", "false"));
    expect(toggle).toHaveFocus();
  });
});
