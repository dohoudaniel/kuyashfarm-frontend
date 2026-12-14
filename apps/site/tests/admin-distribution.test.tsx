import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";
import { expectAsksFirst } from "./confirm-delete";
import { abilitiesOf, appsOf } from "./accounts";

/**
 * Distributor tiers and states (Phase 6, CMS-5), and the cash-on-delivery
 * warning on the settings screen.
 *
 * Tiers decide which band a distributor lands in and states are what an
 * applicant can tick. Both were Django-admin only. Only an administrator may
 * change them; the server refuses staff (and deleting anything applications
 * use), and this screen says so rather than offering buttons that fail.
 */

const admin = {
  listDistributorTiers: vi.fn(),
  createDistributorTier: vi.fn(),
  updateDistributorTier: vi.fn(),
  deleteDistributorTier: vi.fn(),
  listStaffStates: vi.fn(),
  createState: vi.fn(),
  updateState: vi.fn(),
  deleteState: vi.fn(),
  // Settings
  getSettings: vi.fn(),
  updateSettings: vi.fn(),
  listShippingRules: vi.fn(),
  createShippingRule: vi.fn(),
  deleteShippingRule: vi.fn(),
  listTaxRules: vi.fn(),
  createTaxRule: vi.fn(),
  updateTaxRule: vi.fn(),
};

vi.mock("@kuyash/api/admin", () =>
  Object.fromEntries(
    Object.keys(admin).map((key) => [
      key,
      (...args: unknown[]) => admin[key as keyof typeof admin](...args),
    ]),
  ),
);
vi.mock("@kuyash/api/applications", () => ({ listStates: () => Promise.resolve([]) }));

let role = "ADMIN";
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({
    isLoading: false,
    isAuthenticated: true,
    isBackOffice: true,
    user: { role, full_name: "Ada", abilities: abilitiesOf(role), apps: appsOf(role) },
  }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/admin/distribution",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@kuyash/site-kit/notifications/NotificationBell", () => ({ NotificationBell: () => null }));

const DistributionClient = (await import("@kuyash/backoffice/distribution/DistributionClient")).default;
const SettingsClient = (await import("@kuyash/backoffice/settings/SettingsClient")).default;
const { AdminShell } = await import("@kuyash/backoffice/AdminShell");

const TIER = {
  id: "t1",
  code: "TIER_1",
  name: "Local",
  description: "One to three states.",
  min_states: 1,
  max_states: 3,
  is_active: true,
  application_count: 2,
};
const STATE = {
  id: "s1",
  name: "Lagos",
  code: "LA",
  zone: "SOUTH_WEST",
  is_active: true,
  application_count: 0,
};

beforeEach(() => {
  vi.clearAllMocks();
  role = "ADMIN";
  admin.listDistributorTiers.mockResolvedValue([TIER]);
  admin.listStaffStates.mockResolvedValue([STATE]);
  admin.updateDistributorTier.mockResolvedValue(TIER);
  admin.createDistributorTier.mockResolvedValue(TIER);
  admin.updateState.mockResolvedValue(STATE);
  admin.createState.mockResolvedValue(STATE);
});

describe("the tiers and states screen", () => {
  it("is in the menu for administrators only", () => {
    const { unmount } = render(<AdminShell>page</AdminShell>);
    expect(screen.getAllByRole("link", { name: /tiers and states/i })[0]).toHaveAttribute(
      "href",
      "/admin/distribution",
    );
    unmount();

    role = "STAFF";
    render(<AdminShell>page</AdminShell>);
    expect(screen.queryByRole("link", { name: /tiers and states/i })).not.toBeInTheDocument();
  });

  it("tells staff it is for administrators instead of offering controls", async () => {
    role = "STAFF";
    render(<DistributionClient />);

    expect(await screen.findByText(/only an administrator/i)).toBeInTheDocument();
    expect(admin.listDistributorTiers).not.toHaveBeenCalled();
  });

  it("lists tiers with their bands and how many applications use them", async () => {
    render(<DistributionClient />);

    const row = (await screen.findByText("Local")).closest("li")!;
    expect(row).toHaveTextContent(/1 to 3 states/i);
    expect(row).toHaveTextContent(/2 applications/i);
  });

  it("adds a tier with no upper limit", async () => {
    render(<DistributionClient />);
    const form = await screen.findByRole("form", { name: /new tier/i });

    await userEvent.type(within(form).getByLabelText(/code/i), "NATIONAL");
    await userEvent.type(within(form).getByLabelText(/^name/i), "National");
    await userEvent.type(within(form).getByLabelText(/fewest states/i), "10");
    await userEvent.click(within(form).getByRole("button", { name: /add tier/i }));

    await waitFor(() =>
      expect(admin.createDistributorTier).toHaveBeenCalledWith({
        code: "NATIONAL",
        name: "National",
        description: "",
        min_states: 10,
        max_states: null,
      }),
    );
  });

  it("edits a tier's band", async () => {
    render(<DistributionClient />);
    await userEvent.click(await screen.findByRole("button", { name: /edit local/i }));
    const form = await screen.findByRole("form", { name: /edit local/i });

    const most = within(form).getByLabelText(/most states/i);
    await userEvent.clear(most);
    await userEvent.type(most, "5");
    await userEvent.click(within(form).getByRole("button", { name: /save/i }));

    await waitFor(() => expect(admin.updateDistributorTier).toHaveBeenCalled());
    expect(admin.updateDistributorTier.mock.calls[0]![0]).toBe("t1");
    expect(admin.updateDistributorTier.mock.calls[0]![1]).toMatchObject({ min_states: 1, max_states: 5 });
  });

  it("deactivates instead of deleting a tier in use, and shows the refusal", async () => {
    admin.deleteDistributorTier.mockRejectedValue(
      new ApiError("Applications have this tier. Deactivate it instead.", 400),
    );
    render(<DistributionClient />);

    await userEvent.click(await screen.findByRole("button", { name: /hide local/i }));
    await waitFor(() => expect(admin.updateDistributorTier).toHaveBeenCalledWith("t1", { is_active: false }));

    await userEvent.click(screen.getByRole("button", { name: /delete local/i }));
    await userEvent.click(await screen.findByRole("button", { name: "Delete tier" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/deactivate it instead/i);
  });

  it("asks before deleting a tier, and Cancel or Escape send nothing (BF-1)", async () => {
    admin.deleteDistributorTier.mockResolvedValue(null);
    render(<DistributionClient />);
    const button = await screen.findByRole("button", { name: /delete local/i });

    await expectAsksFirst({
      open: () => userEvent.click(button),
      title: /delete this tier/i,
      says: [/delete local\? a tier applications already have cannot be deleted; hide it instead/i],
      confirm: /delete tier/i,
      call: admin.deleteDistributorTier,
      args: ["t1"],
    });
    expect(admin.deleteState).not.toHaveBeenCalled();
  });

  it("asks before deleting a state, and Cancel or Escape send nothing (BF-1)", async () => {
    admin.deleteState.mockResolvedValue(null);
    render(<DistributionClient />);
    const button = await screen.findByRole("button", { name: /delete lagos/i });

    await expectAsksFirst({
      open: () => userEvent.click(button),
      title: /delete this state/i,
      says: [/delete lagos\? a state applications cover, or a delivery rule names, cannot be deleted/i],
      confirm: /delete state/i,
      call: admin.deleteState,
      args: ["s1"],
    });
    expect(admin.deleteDistributorTier).not.toHaveBeenCalled();
  });

  it("adds and hides a state", async () => {
    render(<DistributionClient />);
    const form = await screen.findByRole("form", { name: /new state/i });

    await userEvent.type(within(form).getByLabelText(/^name/i), "Testland");
    await userEvent.type(within(form).getByLabelText(/code/i), "TL");
    await userEvent.selectOptions(within(form).getByLabelText(/zone/i), "NORTH_CENTRAL");
    await userEvent.click(within(form).getByRole("button", { name: /add state/i }));

    await waitFor(() =>
      expect(admin.createState).toHaveBeenCalledWith({
        name: "Testland",
        code: "TL",
        zone: "NORTH_CENTRAL",
      }),
    );

    await userEvent.click(screen.getByRole("button", { name: /hide lagos/i }));
    await waitFor(() => expect(admin.updateState).toHaveBeenCalledWith("s1", { is_active: false }));
  });
});

describe("the cash-on-delivery switch", () => {
  const SETTINGS = {
    id: "1",
    free_shipping_threshold: "80000.00",
    default_currency: "NGN",
    support_email: "",
    support_phone: "",
    cod_enabled: false,
    guest_checkout_enabled: true,
    reservation_minutes: 30,
    registration_number: "",
    reconciliation_report_to: "",
    address: "",
    opening_hours: "",
    updated_at: new Date().toISOString(),
  };

  beforeEach(() => {
    admin.getSettings.mockResolvedValue(SETTINGS);
    admin.listShippingRules.mockResolvedValue([]);
    admin.listTaxRules.mockResolvedValue([]);
  });

  // The warning that cash collection was not built went when it was: a
  // delivered cash order is paid when the driver records the cash, and staff
  // can record it on the order (CD-1 to CD-4). Since SA-8d the setting is the
  // mockup's switch, saved with the rest of the settings.
  it("switches cash on delivery on and saves it, with no warning about collecting cash", async () => {
    admin.updateSettings.mockImplementation(async (input: object) => ({ ...SETTINGS, ...input }));
    render(<SettingsClient />);
    const cash = await screen.findByRole("switch", { name: /cash on delivery/i });
    expect(cash).toHaveAttribute("aria-checked", "false");

    await userEvent.click(cash);
    expect(cash).toHaveAttribute("aria-checked", "true");
    expect(screen.queryByRole("note", { name: /cash on delivery/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/cash collection is not built/i)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /save changes/i }));
    await waitFor(() => expect(admin.updateSettings).toHaveBeenCalledWith(expect.objectContaining({ cod_enabled: true })));
  });

  it("asks before deleting a delivery fee, and Cancel or Escape send nothing (BF-1)", async () => {
    admin.listShippingRules.mockResolvedValue([
      { id: "r1", name: "Lagos rate", state: "Lagos", flat_rate: "2500.00" },
    ]);
    admin.deleteShippingRule.mockResolvedValue(null);
    render(<SettingsClient />);
    const button = await screen.findByRole("button", { name: /delete lagos rate/i });

    await expectAsksFirst({
      open: () => userEvent.click(button),
      title: /delete this delivery fee/i,
      says: [/delete lagos rate \(lagos, .*2,500.*\)\? orders already placed keep the fee/i],
      confirm: /delete rule/i,
      call: admin.deleteShippingRule,
      args: ["r1"],
    });
    expect(await screen.findByText(/rule removed/i)).toBeInTheDocument();
  });

  it("shows it on while it is on", async () => {
    admin.getSettings.mockResolvedValue({ ...SETTINGS, cod_enabled: true });
    render(<SettingsClient />);

    expect(await screen.findByRole("switch", { name: /cash on delivery/i })).toHaveAttribute("aria-checked", "true");
  });
});

describe("results where the form is (P8-F-6)", () => {
  // Every result went to the banner at the top of the screen. "Add tier" is
  // ~500 px down, so a refused band looked like nothing happened (Phase 8
  // audit, 11 December 2026).
  it("reports a refused new tier inside the new-tier form", async () => {
    admin.createDistributorTier.mockRejectedValue(
      new ApiError("The maximum cannot be below the minimum.", 400),
    );
    render(<DistributionClient />);
    const form = await screen.findByRole("form", { name: /new tier/i });
    await userEvent.type(within(form).getByLabelText(/code/i), "BAD");
    await userEvent.type(within(form).getByLabelText(/^name/i), "Bad band");
    await userEvent.type(within(form).getByLabelText(/fewest states/i), "5");
    await userEvent.type(within(form).getByLabelText(/most states/i), "2");
    await userEvent.click(within(form).getByRole("button", { name: /add tier/i }));

    expect(await within(form).findByRole("alert")).toHaveTextContent("The maximum cannot be below the minimum.");
  });

  it("reports a refused delete on the tier's own row", async () => {
    admin.deleteDistributorTier.mockRejectedValue(
      new ApiError("Applications have this tier. Deactivate it instead.", 400),
    );
    render(<DistributionClient />);
    await userEvent.click(await screen.findByRole("button", { name: /delete local/i }));
    await userEvent.click(await screen.findByRole("button", { name: "Delete tier" }));

    const row = screen.getByText("Local").closest("li")!;
    expect(await within(row).findByRole("alert")).toHaveTextContent(/deactivate it instead/i);
  });

  it("reports a new state beside the new-state form", async () => {
    render(<DistributionClient />);
    const form = await screen.findByRole("form", { name: /new state/i });
    await userEvent.type(within(form).getByLabelText(/^name/i), "Testland");
    await userEvent.type(within(form).getByLabelText(/code/i), "TL");
    await userEvent.selectOptions(within(form).getByLabelText(/zone/i), "NORTH_CENTRAL");
    await userEvent.click(within(form).getByRole("button", { name: /add state/i }));

    const section = form.closest("section")!;
    expect(await within(section).findByRole("status")).toHaveTextContent("Testland added.");
  });
});
