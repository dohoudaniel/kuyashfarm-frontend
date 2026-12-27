import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { abilitiesOf } from "./accounts";

/**
 * Settings (spec 23 SA-7 mockup, built in SA-8d).
 *
 * Sections with a contents list beside them, one save for every field of the
 * store's settings, and a bar that counts the unsaved changes. Every field
 * the screen had before stays (owner, SA-8d); delivery days stay one line of
 * text. Delivery fees and tax rates keep their own add and end buttons,
 * because each is its own record.
 */

vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ isAuthenticated: true, isBackOffice: true, user: { role: "ADMIN", abilities: abilitiesOf("ADMIN") } }),
}));

const admin = vi.hoisted(() => ({
  getSettings: vi.fn(),
  updateSettings: vi.fn(),
  listShippingRules: vi.fn(),
  createShippingRule: vi.fn(),
  deleteShippingRule: vi.fn(),
  updateShippingRule: vi.fn(),
  listTaxRules: vi.fn(),
  createTaxRule: vi.fn(),
  updateTaxRule: vi.fn(),
}));

vi.mock("@kuyash/api/admin", () =>
  Object.fromEntries(
    Object.keys(admin).map((key) => [key, (...args: unknown[]) => admin[key as keyof typeof admin](...args)]),
  ),
);
vi.mock("@kuyash/api/applications", () => ({ listStates: () => Promise.resolve([{ id: "s1", name: "Lagos" }]) }));

const SettingsClient = (await import("@kuyash/backoffice/settings/SettingsClient")).default;

const SETTINGS = {
  id: "1",
  free_shipping_threshold: "80000.00",
  default_currency: "NGN",
  support_email: "hello@kuyash.example",
  support_phone: "08039876543",
  address: "",
  opening_hours: "",
  delivery_days: "Tuesdays and Fridays",
  packing_cutoff: "14:00:00",
  whatsapp_number: "",
  map_url: "",
  farm_size_hectares: "56.00",
  area_in_use_hectares: null,
  team_size: 65,
  screen_houses: null,
  people_trained: null,
  certification: "",
  cod_enabled: true,
  guest_checkout_enabled: true,
  reservation_minutes: 30,
  registration_number: "",
  reconciliation_report_to: "",
  updated_at: "2026-12-10T09:00:00Z",
};

beforeEach(() => {
  Object.values(admin).forEach((fn) => fn.mockReset());
  admin.getSettings.mockResolvedValue(SETTINGS);
  admin.updateSettings.mockImplementation(async (input: object) => ({ ...SETTINGS, ...input }));
  admin.listShippingRules.mockResolvedValue([]);
  admin.listTaxRules.mockResolvedValue([]);
});

async function ready() {
  render(<SettingsClient />);
  await screen.findByLabelText(/free delivery from/i);
}

describe("the layout", () => {
  it("lists its sections, then the other administrator screens", async () => {
    await ready();
    const contents = screen.getByRole("navigation", { name: "Settings sections" });
    const links = within(contents).getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")]);
    expect(links).toEqual([
      ["Shop and delivery", "#shop"],
      ["Contact", "#contact"],
      ["Farm facts", "#facts"],
      ["Tax", "#tax"],
      ["Records", "#records"],
      ["Staff and invitations", "/admin/staff"],
      ["Tiers and states", "/admin/distribution"],
    ]);
    for (const name of ["Shop and delivery", "Contact", "Farm facts", "Tax", "Records"]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeInTheDocument();
    }
  });

  it("keeps delivery days as one line of text (owner, SA-8d)", async () => {
    await ready();
    expect(screen.getByLabelText(/delivery days/i)).toHaveValue("Tuesdays and Fridays");
    expect(screen.queryByRole("button", { name: /^tue$/i })).toBeNull();
  });
});

describe("unsaved changes", () => {
  it("shows no bar until something changes, then counts, shows the old value and discards", async () => {
    await ready();
    expect(screen.queryByRole("region", { name: "Unsaved changes" })).toBeNull();

    const threshold = screen.getByLabelText(/free delivery from/i);
    await userEvent.clear(threshold);
    await userEvent.type(threshold, "60000");
    const bar = screen.getByRole("region", { name: "Unsaved changes" });
    expect(bar).toHaveTextContent("1 unsaved change");
    expect(screen.getByText(/was ₦80,000\.00/i)).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText(/support phone/i), "0");
    expect(bar).toHaveTextContent("2 unsaved changes");

    await userEvent.click(within(bar).getByRole("button", { name: "Discard" }));
    expect(threshold).toHaveValue("80000.00");
    expect(screen.queryByRole("region", { name: "Unsaved changes" })).toBeNull();
    expect(admin.updateSettings).not.toHaveBeenCalled();
  });

  it("keeps a change that is not saved yet when a delivery fee is added", async () => {
    admin.createShippingRule.mockResolvedValue({});
    await ready();
    await userEvent.type(screen.getByLabelText(/support phone/i), "9");

    await userEvent.type(screen.getByLabelText(/^name/i, { selector: "#rule_name" }), "Lagos");
    await userEvent.type(screen.getByLabelText(/fee/i), "2500");
    await userEvent.click(screen.getByRole("button", { name: /add rule/i }));

    await waitFor(() => expect(admin.listShippingRules).toHaveBeenCalledTimes(2));
    expect(screen.getByLabelText(/support phone/i)).toHaveValue("080398765439");
    expect(screen.getByRole("region", { name: "Unsaved changes" })).toHaveTextContent("1 unsaved change");
  });

  it("counts from what was saved once it is saved", async () => {
    await ready();
    await userEvent.type(screen.getByLabelText(/support phone/i), "9");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(admin.updateSettings).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByRole("region", { name: "Unsaved changes" })).toBeNull());
    expect(await screen.findByRole("status")).toHaveTextContent(/saved/i);
  });
});

describe("shop and delivery", () => {
  it("edits the packing cut-off, and an emptied one is sent as unset", async () => {
    await ready();
    const cutoff = screen.getByLabelText(/packing cut-off/i);
    expect(cutoff).toHaveValue("14:00");

    await userEvent.clear(cutoff);
    await userEvent.type(cutoff, "13:30");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(admin.updateSettings).toHaveBeenCalledWith(expect.objectContaining({ packing_cutoff: "13:30" })),
    );

    await userEvent.clear(cutoff);
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(admin.updateSettings).toHaveBeenLastCalledWith(expect.objectContaining({ packing_cutoff: null })),
    );
  });

  it("sets the largest cash order, and says who may pay cash (A4 BIZ-5)", async () => {
    admin.getSettings.mockResolvedValue({ ...SETTINGS, cod_max_order: "50000.00" });
    await ready();
    const largest = screen.getByLabelText(/largest cash order/i);
    expect(largest).toHaveValue("50000.00");
    expect(screen.getByText(/signed-in customers with a confirmed email/i)).toBeInTheDocument();
    // A cash order is confirmed as soon as it is placed.
    expect(screen.queryByText(/wait for you to confirm/i)).toBeNull();

    await userEvent.clear(largest);
    await userEvent.type(largest, "80000");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(admin.updateSettings).toHaveBeenCalledWith({ cod_max_order: "80000" }));
  });

  it("switches cash on delivery and guest checkout", async () => {
    await ready();
    const cash = screen.getByRole("switch", { name: /cash on delivery/i });
    const guests = screen.getByRole("switch", { name: /checkout without an account/i });
    expect(cash).toHaveAttribute("aria-checked", "true");

    await userEvent.click(cash);
    await userEvent.click(guests);
    expect(cash).toHaveAttribute("aria-checked", "false");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(admin.updateSettings).toHaveBeenCalledWith(
        expect.objectContaining({ cod_enabled: false, guest_checkout_enabled: false }),
      ),
    );
  });

  it("saves only what was changed, so an old page undoes nobody's newer change (A4 BIZ-8)", async () => {
    await ready();
    await userEvent.click(screen.getByRole("switch", { name: /cash on delivery/i }));
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(admin.updateSettings).toHaveBeenCalledWith({ cod_enabled: false }));

    // And back again: compared with what was saved, not with the first load.
    await userEvent.click(screen.getByRole("switch", { name: /cash on delivery/i }));
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(admin.updateSettings).toHaveBeenLastCalledWith({ cod_enabled: true }));
  });

  it("no longer warns that cash collection is missing: drivers and staff record it (CD-1 to CD-4)", async () => {
    await ready();
    expect(screen.queryByText(/cash collection is not built/i)).toBeNull();
    expect(screen.queryByRole("note", { name: /cash on delivery/i })).toBeNull();
  });
});

describe("farm facts", () => {
  it("previews them as the site shows them, leaving out an empty one", async () => {
    await ready();
    const preview = screen.getByRole("group", { name: /how the site shows them/i });
    expect(preview).toHaveTextContent("56hectares");
    expect(preview).toHaveTextContent("65people");
    expect(preview).not.toHaveTextContent(/screen house/);

    await userEvent.type(screen.getByLabelText(/screen houses/i), "1");
    expect(preview).toHaveTextContent("1screen house");
    await userEvent.clear(screen.getByLabelText(/team size/i));
    expect(preview).not.toHaveTextContent("people");
  });
});

describe("a delivery rule's own free-delivery figure (P8-F-8)", () => {
  const lagos = {
    id: "rule-1",
    name: "Lagos same-day",
    state: "Lagos",
    flat_rate: "2500.00",
    free_threshold_override: "150000.00",
    priority: 0,
    is_active: true,
  };

  it("shows a rule's own figure, and the shop's figure says rules can override it", async () => {
    admin.listShippingRules.mockResolvedValue([lagos, { ...lagos, id: "rule-2", name: "Everywhere", state: "", free_threshold_override: null }]);
    await ready();

    const rules = screen.getByRole("list", { name: "Delivery rules" });
    const [own, plain] = within(rules).getAllByRole("listitem");
    expect(own).toHaveTextContent("Lagos same-day Lagos · ₦2,500.00 · free from ₦150,000.00");
    expect(plain).not.toHaveTextContent(/free from/);
    expect(screen.getByText(/unless a delivery fee rule below sets its own/i)).toBeInTheDocument();
    expect(screen.queryByText(/this one figure/i)).toBeNull();
  });

  it("edits a rule in the same form, instead of deleting and adding it again (A4 FE-28)", async () => {
    admin.listShippingRules.mockResolvedValue([lagos]);
    admin.updateShippingRule.mockResolvedValue({});
    await ready();
    await userEvent.click(screen.getByRole("button", { name: `Edit ${lagos.name}` }));
    const name = screen.getByLabelText(/^name/i, { selector: "#rule_name" });
    expect(name).toHaveValue(lagos.name);
    expect(name).toHaveFocus();
    const fee = screen.getByLabelText(/^fee/i);
    expect(fee).toHaveValue(lagos.flat_rate);
    await userEvent.clear(fee);
    await userEvent.type(fee, "2500.00");
    await userEvent.click(screen.getByRole("button", { name: "Save rule" }));
    await waitFor(() =>
      expect(admin.updateShippingRule).toHaveBeenCalledWith("rule-1", {
        name: lagos.name, state: lagos.state, flat_rate: "2500.00", free_threshold_override: lagos.free_threshold_override,
      }),
    );
    expect(admin.createShippingRule).not.toHaveBeenCalled();
    expect(await screen.findByRole("button", { name: /add rule/i })).toBeInTheDocument();
    expect(name).toHaveValue("");
  });

  it("leaves the rule alone when editing is cancelled (A4 FE-28)", async () => {
    admin.listShippingRules.mockResolvedValue([lagos]);
    await ready();
    await userEvent.click(screen.getByRole("button", { name: `Edit ${lagos.name}` }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(admin.updateShippingRule).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/^name/i, { selector: "#rule_name" })).toHaveValue("");
  });

  it("sets a new rule's own figure, and sends none when it is left empty", async () => {
    admin.createShippingRule.mockResolvedValue({});
    await ready();
    const name = screen.getByLabelText(/^name/i, { selector: "#rule_name" });
    const own = screen.getByLabelText("Its own free-delivery figure (₦)");

    await userEvent.type(name, "Lagos same-day");
    await userEvent.type(screen.getByLabelText(/fee/i), "2500");
    await userEvent.type(own, "150000");
    await userEvent.click(screen.getByRole("button", { name: /add rule/i }));
    await waitFor(() =>
      expect(admin.createShippingRule).toHaveBeenLastCalledWith(
        expect.objectContaining({ name: "Lagos same-day", flat_rate: "2500", free_threshold_override: "150000" }),
      ),
    );
    await waitFor(() => expect(own).toHaveValue(""));

    await userEvent.type(name, "Abuja");
    await userEvent.type(screen.getByLabelText(/fee/i), "3000");
    await userEvent.click(screen.getByRole("button", { name: /add rule/i }));
    await waitFor(() =>
      expect(admin.createShippingRule).toHaveBeenLastCalledWith(
        expect.objectContaining({ name: "Abuja", free_threshold_override: null }),
      ),
    );
  });
});
