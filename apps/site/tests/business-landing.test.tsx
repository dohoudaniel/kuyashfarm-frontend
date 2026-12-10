import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import type { StoreConfig } from "@kuyash/api/types";

/**
 * The business pages (AB-6, D-09, D-20, D-22): a landing page from real data
 * above the application form, signed in or out.
 *
 * - one `main` and one `h1` either way;
 * - what you get is only what the system does: bulk prices once verified, and
 *   for distributors the tier for the states covered. No tier discounts (the
 *   multiplier is stored but not applied) and no "territory allocation";
 * - the distributor tiers come from `GET /tiers/`, and the block is absent
 *   when there are none;
 * - a signed-out visitor's "Sign in to apply" and "Create an account" both
 *   return to the page;
 * - each field error is tied to its field with `aria-describedby`.
 */

const auth = { user: null as unknown, isAuthenticated: false, isLoading: false };
const api = { listTiers: vi.fn(), listStates: vi.fn() };

vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("@kuyash/api/applications", async (original) => ({
  ...(await original<typeof import("@kuyash/api/applications")>()),
  listTiers: () => api.listTiers(),
  listStates: () => api.listStates(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/become-distributor",
}));

const { StoreConfigProvider } = await import("@kuyash/site-kit/contact/StoreConfigContext");
const distributor = await import("@/app/become-distributor/page");
const wholesaler = await import("@/app/become-wholesaler/page");

const TIERS = [
  { code: "BRONZE", name: "Bronze", description: "For a single state.", min_states: 1, max_states: 1 },
  { code: "SILVER", name: "Silver", description: "For a region.", min_states: 2, max_states: 5 },
  { code: "GOLD", name: "Gold", description: "For a wide network.", min_states: 6, max_states: null },
];

const CONTACT = { support_phone: "0803 987 6543", support_email: "trade@kuyashfarm.com" } as StoreConfig;

function page(which: "distributor" | "wholesaler", config: StoreConfig | null = null) {
  const Page = which === "distributor" ? distributor.default : wholesaler.default;
  return render(
    <StoreConfigProvider config={config}>
      <Page />
    </StoreConfigProvider>,
  );
}

function signIn() {
  auth.user = { full_name: "Ada Okafor", email: "ada@example.com", phone: "08039876543" };
  auth.isAuthenticated = true;
}

beforeEach(() => {
  auth.user = null;
  auth.isAuthenticated = false;
  auth.isLoading = false;
  api.listTiers.mockReset().mockResolvedValue(TIERS);
  api.listStates.mockReset().mockResolvedValue([]);
});

describe.each(["distributor", "wholesaler"] as const)("the %s page", (which) => {
  const path = `/become-${which}`;

  it("has one main and one h1, signed out", async () => {
    const { container } = page(which);
    await waitFor(() => expect(api.listTiers).toHaveBeenCalledTimes(which === "distributor" ? 1 : 0));
    expect(container.querySelectorAll("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("has one main and one h1, signed in", async () => {
    signIn();
    const { container } = page(which);
    await screen.findByRole("button", { name: /submit application/i });
    expect(container.querySelectorAll("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("sends a signed-out visitor to sign in or register and back", () => {
    page(which);
    const next = encodeURIComponent(path);
    expect(screen.getByRole("link", { name: "Sign in to apply" })).toHaveAttribute("href", `/login?next=${next}`);
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", `/register?next=${next}`);
    expect(screen.queryByRole("button", { name: /submit application/i })).toBeNull();
  });

  it("says what happens, in four steps, with the review promise", () => {
    page(which);
    const steps = within(screen.getByRole("region", { name: "How it works" })).getAllByRole("listitem");
    expect(steps).toHaveLength(4);
    expect(steps[0]).toHaveTextContent(/create an account or sign in/i);
    expect(steps[2]).toHaveTextContent("We review it within two business days.");
    expect(steps[3]).toHaveTextContent(/approval upgrades your account's prices/i);
  });

  it("promises only what the system does", () => {
    const { container } = page(which);
    const offer = screen.getByRole("region", { name: "What you get" });
    expect(offer).toHaveTextContent(/bulk prices on products that have them/i);
    expect(container.textContent).not.toMatch(/territory|discount|tiered pricing/i);
  });

  it("drops territory allocation and tier discounts from the metadata", () => {
    const { metadata } = which === "distributor" ? distributor : wholesaler;
    expect(JSON.stringify(metadata)).not.toMatch(/territory|discount|tiered pricing/i);
  });

  it("shows the phone and email from the store settings, and nothing when unset", () => {
    page(which, CONTACT);
    const questions = screen.getByRole("region", { name: "Questions?" });
    expect(within(questions).getByRole("link", { name: "0803 987 6543" })).toHaveAttribute("href", "tel:08039876543");
    expect(within(questions).getByRole("link", { name: "trade@kuyashfarm.com" })).toHaveAttribute(
      "href",
      "mailto:trade@kuyashfarm.com",
    );
  });

  it("leaves the questions line out without contact settings", () => {
    page(which, null);
    expect(screen.queryByRole("region", { name: "Questions?" })).toBeNull();
  });
});

describe("the distributor tiers", () => {
  it("come from the API with name, states covered and description", async () => {
    page("distributor");
    const block = await screen.findByRole("region", { name: "Distributor tiers" });
    const rows = within(block).getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent("Bronze");
    expect(rows[0]).toHaveTextContent("1 state");
    expect(rows[0]).toHaveTextContent("For a single state.");
    expect(rows[1]).toHaveTextContent("2 to 5 states");
    expect(rows[2]).toHaveTextContent("6 states or more");
  });

  it("are absent when there are none", async () => {
    api.listTiers.mockResolvedValue([]);
    page("distributor");
    await waitFor(() => expect(api.listTiers).toHaveBeenCalled());
    expect(screen.queryByRole("region", { name: "Distributor tiers" })).toBeNull();
  });

  it("are absent when the API fails", async () => {
    api.listTiers.mockRejectedValue(new Error("down"));
    page("distributor");
    await waitFor(() => expect(api.listTiers).toHaveBeenCalled());
    expect(screen.queryByRole("region", { name: "Distributor tiers" })).toBeNull();
  });

  it("are not on the wholesale page", async () => {
    page("wholesaler");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByRole("region", { name: "Distributor tiers" })).toBeNull();
  });

  it("the distributor offer names the tier for the states covered", () => {
    page("distributor");
    expect(screen.getByRole("region", { name: "What you get" })).toHaveTextContent(/tier that matches the states you cover/i);
  });
});

describe("field errors (D-22)", () => {
  it("are tied to their fields with aria-describedby", async () => {
    signIn();
    api.listStates.mockResolvedValue([{ id: "s1", name: "Lagos", code: "LA", zone: "SOUTH_WEST" }]);
    page("distributor");
    await screen.findByRole("button", { name: "Lagos" });
    // Submitted straight, past the browser's own required-field check, so the
    // form's checks run on every empty field at once.
    const submit = await screen.findByRole("button", { name: /submit application/i });
    fireEvent.submit(submit.closest("form")!);
    await screen.findByText("Please correct the highlighted fields.");

    const invalid = [...document.querySelectorAll('[aria-invalid="true"]')];
    // Business name, address, years trading, outlets, volume and the states,
    // at least: every required field left empty.
    expect(invalid.length).toBeGreaterThanOrEqual(3);
    for (const field of invalid) {
      const ids = field.getAttribute("aria-describedby");
      expect(ids, field.id).toBeTruthy();
      const text = ids!
        .split(" ")
        .map((id) => document.getElementById(id)?.textContent ?? "")
        .join(" ");
      expect(text.trim(), field.id).not.toBe("");
    }

    // The states picker is a group of buttons, not an input; its error is tied to the group.
    const states = screen.getByRole("group", { name: /coverage area/i });
    expect(states).toHaveAttribute("aria-invalid", "true");
    expect(document.getElementById(states.getAttribute("aria-describedby")!)).toHaveTextContent(
      "Select the states you can distribute in.",
    );
  });
});
