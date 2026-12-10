import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";
import { expectOnAdminTable } from "./admin-table";
import { abilitiesOf, appsOf } from "./accounts";

/**
 * The back office.
 *
 * These screens are the answer to PRD §13 Q4 and the reason Django Admin is
 * off in production. They had no tests at all until now.
 *
 * What is worth testing here is not that a table renders. It is the handful of
 * decisions that fail silently:
 *
 *  * the guard must distinguish *loading* from *signed out*, or it bounces
 *    every administrator on every refresh;
 *  * an empty table after a failed request must not read as a quiet day;
 *  * a reviewer's internal note must never be sent as the applicant's reason;
 *  * a driver must not be able to reach dispatch.
 */

const admin = {
  listAllProducts: vi.fn(),
  listProductImages: vi.fn(),
  uploadProductImage: vi.fn(),
  setPrimaryImage: vi.fn(),
  deleteProductImage: vi.fn(),
  listStaffOrders: vi.fn(),
  setOrderStatus: vi.fn(),
  refundOrder: vi.fn(),
  recordCash: vi.fn(),
  listStaffPosts: vi.fn(),
  createPost: vi.fn(),
  updatePost: vi.fn(),
  deletePost: vi.fn(),
  listStaffApplications: vi.fn(),
  approveApplication: vi.fn(),
  rejectApplication: vi.fn(),
  claimApplication: vi.fn(),
  downloadApplicationDocument: vi.fn(),
};

// Listed explicitly rather than proxied. A catch-all `get` also answers the
// probes Vitest makes on a module namespace — `__esModule`, `default`,
// `Symbol.toStringTag` — and answering those with `undefined` leaves the
// module looking importable while every function is missing.
vi.mock("@kuyash/api/admin", () => ({
  listAllProducts: (...a: unknown[]) => admin.listAllProducts(...a),
  listProductImages: (...a: unknown[]) => admin.listProductImages(...a),
  uploadProductImage: (...a: unknown[]) => admin.uploadProductImage(...a),
  setPrimaryImage: (...a: unknown[]) => admin.setPrimaryImage(...a),
  deleteProductImage: (...a: unknown[]) => admin.deleteProductImage(...a),
  listStaffOrders: (...a: unknown[]) => admin.listStaffOrders(...a),
  setOrderStatus: (...a: unknown[]) => admin.setOrderStatus(...a),
  refundOrder: (...a: unknown[]) => admin.refundOrder(...a),
  recordCash: (...a: unknown[]) => admin.recordCash(...a),
  listStaffPosts: (...a: unknown[]) => admin.listStaffPosts(...a),
  createPost: (...a: unknown[]) => admin.createPost(...a),
  updatePost: (...a: unknown[]) => admin.updatePost(...a),
  deletePost: (...a: unknown[]) => admin.deletePost(...a),
  POST_CATEGORIES: [
    { value: "POULTRY", label: "Poultry farming" },
    { value: "CROPS", label: "Crop production" },
  ],
  listStaffApplications: (...a: unknown[]) => admin.listStaffApplications(...a),
  approveApplication: (...a: unknown[]) => admin.approveApplication(...a),
  rejectApplication: (...a: unknown[]) => admin.rejectApplication(...a),
  claimApplication: (...a: unknown[]) => admin.claimApplication(...a),
  downloadApplicationDocument: (...a: unknown[]) => admin.downloadApplicationDocument(...a),
}));

let auth = { isLoading: false, isAuthenticated: true, isBackOffice: true, user: { role: "ADMIN", abilities: abilitiesOf("ADMIN"), apps: appsOf("ADMIN") } };
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth }));

const replace = vi.fn();
// Two-factor is on for this account; the gate itself is tested in
// admin-two-factor-gate.test.tsx.
vi.mock("@kuyash/api/auth", () => ({
  getTwoFactorStatus: () =>
    Promise.resolve({ enabled: true, required: true, recommended: true, method: "TOTP", confirmed_at: null, recovery_codes_remaining: 8 }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  usePathname: () => "/admin",
  useSearchParams: () => new URLSearchParams(),
}));

const { AdminGuard } = await import("@kuyash/backoffice/AdminGuard");
const OrdersClient = (await import("@kuyash/backoffice/orders/OrdersClient")).default;
const ApplicationsClient = (await import("@kuyash/backoffice/applications/ApplicationsClient")).default;
const BlogAdminClient = (await import("@kuyash/backoffice/blog/BlogAdminClient")).default;

beforeEach(() => {
  vi.clearAllMocks();
  auth = { isLoading: false, isAuthenticated: true, isBackOffice: true, user: { role: "ADMIN", abilities: abilitiesOf("ADMIN"), apps: appsOf("ADMIN") } };
  admin.listStaffOrders.mockResolvedValue({ results: [], count: 0 });
  admin.listStaffApplications.mockResolvedValue({ results: [], count: 0 });
  admin.listStaffPosts.mockResolvedValue({ results: [], count: 0 });
});

describe("AdminGuard", () => {
  it("waits rather than redirecting while the session is still loading", () => {
    // `/auth/me/` is a round-trip away on every page load. A guard that
    // renders its signed-out branch during that window bounces a legitimate
    // administrator to the login page on every single refresh.
    auth = { ...auth, isLoading: true, isAuthenticated: false, isBackOffice: false };

    render(
      <AdminGuard>
        <p>back office</p>
      </AdminGuard>,
    );

    expect(replace).not.toHaveBeenCalled();
    expect(screen.queryByText("back office")).not.toBeInTheDocument();
  });

  it("sends a signed-out visitor to sign in, and back again afterwards", async () => {
    auth = { ...auth, isLoading: false, isAuthenticated: false, isBackOffice: false };

    render(
      <AdminGuard>
        <p>back office</p>
      </AdminGuard>,
    );

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/login?next=/admin"));
  });

  it("tells a customer plainly instead of bouncing them", () => {
    // A silent redirect reads as a broken link, and they may have followed one
    // from a colleague. Saying so reveals nothing: `is_back_office` is already
    // on their own /auth/me/ response.
    auth = { ...auth, isBackOffice: false, user: { role: "CUSTOMER", abilities: abilitiesOf("CUSTOMER"), apps: appsOf("CUSTOMER") } };

    render(
      <AdminGuard>
        <p>back office</p>
      </AdminGuard>,
    );

    expect(screen.getByText(/this area is for staff/i)).toBeInTheDocument();
    expect(screen.queryByText("back office")).not.toBeInTheDocument();
  });

  it("lets staff through", async () => {
    render(
      <AdminGuard>
        <p>back office</p>
      </AdminGuard>,
    );

    expect(await screen.findByText("back office")).toBeInTheDocument();
  });
});

describe("failures are not shown as emptiness", () => {
  it("an orders request that failed does not read as a quiet day", async () => {
    // An empty table after a 403 looks exactly like having no orders, and
    // somebody stops looking for the problem.
    admin.listStaffOrders.mockRejectedValue(new ApiError("Forbidden", 403));

    render(<OrdersClient />);

    expect(await screen.findByRole("alert")).toHaveTextContent(/forbidden/i);
    expect(screen.queryByText(/no orders match/i)).not.toBeInTheDocument();
  });

  it("a genuinely empty result says so", async () => {
    render(<OrdersClient />);

    expect(await screen.findByText(/no orders match/i)).toBeInTheDocument();
  });
});

describe("orders", () => {
  it("shows the server's refusal when a transition is illegal", async () => {
    // The state machine lives on the server. Duplicating it here would create
    // a second definition that drifts — and the one in the browser is the one
    // that can be edited.
    admin.listStaffOrders.mockResolvedValue({
      results: [
        {
          id: "o1",
          order_number: "KF-20260805-00001",
          status: "PENDING",
          payment_status: "UNPAID",
          currency: "NGN",
          grand_total: "15000.00",
          item_count: 2,
          placed_at: new Date("2026-08-05T10:00:00Z").toISOString(),
        },
      ],
      count: 1,
    });
    admin.setOrderStatus.mockRejectedValue(
      new ApiError("Cannot move an order from PENDING to DELIVERED.", 400),
    );

    render(<OrdersClient />);
    await screen.findByText("KF-20260805-00001");

    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: /change status/i }),
      "DELIVERED",
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(/cannot move an order/i);
  });

  it("renders money from the decimal string without doing arithmetic on it", async () => {
    admin.listStaffOrders.mockResolvedValue({
      results: [
        {
          id: "o1",
          order_number: "KF-1",
          status: "PAID",
          payment_status: "PAID",
          currency: "NGN",
          grand_total: "7500.00",
          item_count: 1,
          placed_at: new Date("2026-08-05T10:00:00Z").toISOString(),
        },
      ],
      count: 1,
    });

    render(<OrdersClient />);

    expect(await screen.findByText(/7,500/)).toBeInTheDocument();
  });

  it("renders the date from the field the API actually sends", async () => {
    /*
     * These fixtures were written from the *client's* interface rather than
     * the API, and the interface had `created_at` where the server sends
     * `placed_at`. The screen rendered "Invalid Date" to real staff and every
     * test still passed — a mocked test can only be as right as the shape it
     * was given.
     *
     * This assertion would have caught it; the end-to-end run is what actually
     * did.
     */
    admin.listStaffOrders.mockResolvedValue({
      results: [
        {
          id: "o1",
          order_number: "KF-1",
          status: "PAID",
          payment_status: "PAID",
          currency: "NGN",
          grand_total: "7500.00",
          item_count: 1,
          placed_at: new Date("2026-08-05T10:00:00Z").toISOString(),
        },
      ],
      count: 1,
    });

    render(<OrdersClient />);

    await screen.findByText("KF-1");
    expect(screen.queryByText(/invalid date/i)).not.toBeInTheDocument();
  });

  it("shows order and payment statuses in their shared tones", async () => {
    // STATUS_TONES is the one map: a packed order is "info", a partly
    // refunded payment "neutral". The free-form guess read the first as
    // neutral and the second as a success, because it contains "paid".
    admin.listStaffOrders.mockResolvedValue({
      results: [
        {
          id: "o1",
          order_number: "KF-1",
          status: "PACKED",
          payment_status: "PARTIALLY_REFUNDED",
          currency: "NGN",
          grand_total: "7500.00",
          item_count: 1,
          placed_at: new Date("2026-08-05T10:00:00Z").toISOString(),
        },
      ],
      count: 1,
    });

    render(<OrdersClient />);

    expect(await screen.findByText("Packed", { selector: "span" })).toHaveClass("bg-tone-info-bg");
    expect(screen.getByText("Partially refunded", { selector: "span" })).toHaveClass("bg-tone-neutral-bg");
  });

  it("is on AdminTable: each order a card on a phone, with its select and refund (BF-3)", async () => {
    admin.listStaffOrders.mockResolvedValue({
      results: [
        {
          id: "o1",
          order_number: "KF-1",
          status: "PACKED",
          payment_status: "PAID",
          currency: "NGN",
          grand_total: "7500.00",
          item_count: 1,
          placed_at: new Date("2026-08-05T10:00:00Z").toISOString(),
        },
      ],
      count: 1,
    });
    render(<OrdersClient />);

    const table = await expectOnAdminTable("Orders", [
      "Order",
      "Items",
      "Total",
      "Payment",
      "Status",
      "Move to",
      "Refund",
    ]);
    expect(within(table).getByRole("link", { name: "KF-1" })).toHaveAttribute("href", "/orders/KF-1");
    // On a phone the order number is a 44 px tap target, not a 21 px line of text.
    expect(within(table).getByRole("link", { name: "KF-1" })).toHaveClass("min-h-11");
    expect(within(table).getByRole("combobox", { name: "Change status of KF-1" })).toBeInTheDocument();
    expect(within(table).getByRole("button", { name: "Ship KF-1 by courier" })).toBeInTheDocument();
    expect(within(table).getByRole("button", { name: "Refund…" })).toBeInTheDocument();
  });
});

describe("cash owed on cash-on-delivery orders (spec 18 CD-5)", () => {
  const cashOrder = {
    id: "o1",
    order_number: "KF-CASH",
    status: "DELIVERED",
    payment_status: "UNPAID",
    payment_method: "COD",
    currency: "NGN",
    grand_total: "15000.00",
    item_count: 2,
    placed_at: new Date("2026-12-09T10:00:00Z").toISOString(),
  };

  it("filters to the cash still owed", async () => {
    render(<OrdersClient />);
    await waitFor(() => expect(admin.listStaffOrders).toHaveBeenCalled());

    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: /filter by payment/i }),
      "Cash due",
    );

    await waitFor(() =>
      expect(admin.listStaffOrders).toHaveBeenLastCalledWith(
        expect.objectContaining({ cashDue: true }),
      ),
    );
  });

  it("records cash received after confirming the amount", async () => {
    admin.listStaffOrders.mockResolvedValue({ results: [cashOrder], count: 1 });
    admin.recordCash.mockResolvedValue({});
    render(<OrdersClient />);

    expect(await screen.findByText("Cash on delivery")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /record cash received for KF-CASH/i }));

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("₦15,000.00");
    expect(admin.recordCash).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Record ₦15,000.00" }));

    await waitFor(() => expect(admin.recordCash).toHaveBeenCalledWith("KF-CASH", "15000.00"));
    expect(await screen.findByText(/KF-CASH is paid/i)).toBeInTheDocument();
  });

  it("offers nothing on a paid order or a card order", async () => {
    admin.listStaffOrders.mockResolvedValue({
      results: [
        { ...cashOrder, id: "o2", order_number: "KF-PAID", payment_status: "PAID" },
        { ...cashOrder, id: "o3", order_number: "KF-CARD", payment_method: "PAYSTACK" },
        { ...cashOrder, id: "o4", order_number: "KF-GONE", status: "CANCELLED" },
      ],
      count: 3,
    });
    render(<OrdersClient />);

    await screen.findByText("KF-PAID");
    expect(screen.queryByRole("button", { name: /record cash/i })).toBeNull();
  });
});

describe("applications", () => {
  const application = {
    id: "a1",
    application_type: "DISTRIBUTOR",
    status: "PENDING",
    business_name: "Kuyash Foods",
    contact_person: "Ada Okoro",
    contact_email: "ada@example.com",
    contact_phone: "08039876543",
    computed_tier: { code: "TIER_2", name: "Tier 2" },
    review_notes: "",
    reviewed_by_email: "",
    submitted_at: new Date().toISOString(),
  };

  it("is on AdminTable, with the decision form in the application's own row group (BF-3)", async () => {
    admin.listStaffApplications.mockResolvedValue({ results: [application], count: 1 });
    render(<ApplicationsClient />);

    const table = await expectOnAdminTable("Applications", [
      "Business",
      "Type",
      "Contact",
      "Tier",
      "Status",
      "Actions",
    ]);
    expect(within(table).getAllByRole("row")).toHaveLength(2);

    await userEvent.click(within(table).getByRole("button", { name: /reject/i }));
    const form = within(table).getByRole("form", { name: "Reject Kuyash Foods" });
    // A full-width row under the application, inside the same group (the
    // card on a phone), so it is announced as that application's.
    const detail = form.closest('[role="row"]')!;
    expect(within(detail as HTMLElement).getAllByRole("cell")[0]).toHaveAttribute("colspan", "6");
    const group = detail.closest('[role="rowgroup"]') as HTMLElement;
    expect(group).toHaveAccessibleName(/^Kuyash Foods/);
    expect(within(group).getAllByRole("row")).toHaveLength(2);

    await userEvent.click(within(form).getByRole("button", { name: "Cancel" }));
    expect(within(table).queryByRole("form")).not.toBeInTheDocument();
    expect(admin.rejectApplication).not.toHaveBeenCalled();
  });

  it("renders the tier as a name, not an object", async () => {
    // `computed_tier` is a nested object. Rendering it directly throws
    // "Objects are not valid as a React child" and takes the screen down.
    admin.listStaffApplications.mockResolvedValue({ results: [application], count: 1 });

    render(<ApplicationsClient />);

    expect(await screen.findByText("Tier 2")).toBeInTheDocument();
  });

  it("asks only for the reason the applicant reads, and never for a private note", async () => {
    // A private note sent with a rejection would reach the person it is about:
    // the API stores the reason in `review_notes` and emails it to them. It has
    // no internal field on rejection, so the screen asks for one thing, says
    // who reads it, and sends only that (tests/application-review.test.tsx
    // checks the request body itself). BO-3: an inline form, not prompt().
    admin.listStaffApplications.mockResolvedValue({ results: [application], count: 1 });
    admin.rejectApplication.mockResolvedValue(application);

    render(<ApplicationsClient />);
    await userEvent.click(await screen.findByRole("button", { name: /^reject$/i }));

    const form = screen.getByRole("form", { name: /reject kuyash foods/i });
    // One field only, and it is the first thing focused.
    expect(within(form).getAllByRole("textbox")).toHaveLength(1);
    expect(within(form).getByRole("textbox")).toHaveFocus();
    await userEvent.type(within(form).getByLabelText(/reason/i), "Not enough coverage");
    await userEvent.click(within(form).getByRole("button", { name: "Reject application" }));

    await waitFor(() => expect(admin.rejectApplication).toHaveBeenCalledWith("a1", "Not enough coverage"));
    expect(admin.rejectApplication).toHaveBeenCalledTimes(1);
  });

  it("does not reject when no reason is given", async () => {
    admin.listStaffApplications.mockResolvedValue({ results: [application], count: 1 });

    render(<ApplicationsClient />);
    await userEvent.click(await screen.findByRole("button", { name: /^reject$/i }));
    const form = screen.getByRole("form", { name: /reject kuyash foods/i });
    await userEvent.type(within(form).getByLabelText(/reason/i), "   ");
    await userEvent.click(within(form).getByRole("button", { name: "Reject application" }));

    expect(admin.rejectApplication).not.toHaveBeenCalled();
  });

  it("sends nothing when the rejection is cancelled, and gives focus back", async () => {
    admin.listStaffApplications.mockResolvedValue({ results: [application], count: 1 });

    render(<ApplicationsClient />);
    const opener = await screen.findByRole("button", { name: /^reject$/i });
    await userEvent.click(opener);
    await userEvent.type(screen.getByLabelText(/reason/i), "Changed my mind");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("form", { name: /reject kuyash foods/i })).toBeNull();
    expect(opener).toHaveFocus();
    expect(admin.rejectApplication).not.toHaveBeenCalled();
  });

  it("closes the form on Escape without sending anything", async () => {
    admin.listStaffApplications.mockResolvedValue({ results: [application], count: 1 });

    render(<ApplicationsClient />);
    const opener = await screen.findByRole("button", { name: /^approve$/i });
    await userEvent.click(opener);
    expect(screen.getByRole("form", { name: /approve kuyash foods/i })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("form", { name: /approve kuyash foods/i })).toBeNull();
    expect(opener).toHaveFocus();
    expect(admin.approveApplication).not.toHaveBeenCalled();
  });

  it("approves with an optional internal note, empty when none is written", async () => {
    admin.listStaffApplications.mockResolvedValue({ results: [application], count: 1 });
    admin.approveApplication.mockResolvedValue(application);

    render(<ApplicationsClient />);
    await userEvent.click(await screen.findByRole("button", { name: /^approve$/i }));
    const form = screen.getByRole("form", { name: /approve kuyash foods/i });
    expect(within(form).getByLabelText(/internal note/i)).toHaveFocus();
    await userEvent.click(within(form).getByRole("button", { name: "Approve application" }));

    await waitFor(() => expect(admin.approveApplication).toHaveBeenCalledWith("a1", ""));
  });

  it("shows the status in its shared tone", async () => {
    // UNDER_REVIEW is "info" in STATUS_TONES; the old free-form guess
    // painted anything with "review" in it as a warning.
    admin.listStaffApplications.mockResolvedValue({
      results: [{ ...application, status: "UNDER_REVIEW" }],
      count: 1,
    });

    render(<ApplicationsClient />);

    expect(await screen.findByText("Under review", { selector: "span" })).toHaveClass("bg-tone-info-bg", "text-tone-info");
  });
});

describe("reviewing an application in full (spec 18 AR-2, AR-3)", () => {
  const full = {
    id: "a1",
    application_type: "DISTRIBUTOR",
    status: "PENDING",
    business_name: "Kuyash Foods",
    business_address: "12 Market Road, Lafia",
    years_in_business: 6,
    contact_person: "Ada Okoro",
    contact_email: "ada@example.com",
    contact_phone: "08039876543",
    applicant_email: "ada@example.com",
    computed_tier: { code: "TIER_2", name: "Tier 2", min_states: 2 },
    states: [
      { id: "s1", code: "NA", name: "Nasarawa", zone: "NORTH_CENTRAL" },
      { id: "s2", code: "PL", name: "Plateau", zone: "NORTH_CENTRAL" },
      { id: "s3", code: "LA", name: "Lagos", zone: "SOUTH_WEST" },
    ],
    specialty_areas: ["Poultry", "Grains"],
    monthly_volume_capacity: "20 tonnes",
    retail_network_size: 40,
    warehouse_info: "Cold room, 200 m²",
    trade_references: "Lafia Grains Ltd",
    has_cac_number: true,
    has_tax_id: false,
    documents: [
      { id: "d1", document_type: "CAC_CERTIFICATE", original_filename: "cac.pdf", uploaded_at: "2026-12-09T10:00:00Z" },
    ],
    review_notes: "",
    reviewed_by_email: "",
    reviewed_at: null,
    decision_reason: "",
    submitted_at: "2026-12-09T09:00:00Z",
  };

  function withAuthEmail(email: string, role = "STAFF") {
    auth = { ...auth, user: { role, email, abilities: abilitiesOf(role), apps: appsOf(role) } as typeof auth.user };
  }

  it("shows everything the applicant entered, never the CAC or tax values", async () => {
    admin.listStaffApplications.mockResolvedValue({ results: [full], count: 1 });
    render(<ApplicationsClient />);

    await userEvent.click(await screen.findByRole("button", { name: "Details for Kuyash Foods" }));
    const details = screen.getByRole("region", { name: "Kuyash Foods in full" });

    for (const text of [
      "12 Market Road, Lafia",
      "6 years",
      "North Central: Nasarawa, Plateau",
      "South West: Lagos",
      "Poultry, Grains",
      "20 tonnes",
      "40",
      "Cold room, 200 m²",
      "Lafia Grains Ltd",
    ]) {
      expect(within(details).getByText(text)).toBeInTheDocument();
    }
    expect(within(details).getByText(/3 states: tier 2/i)).toBeInTheDocument();
    expect(within(details).getByText("CAC number").nextSibling).toHaveTextContent("Provided");
    expect(within(details).getByText("Tax ID").nextSibling).toHaveTextContent("Not provided");
  });

  it("downloads a document through the signed-in session", async () => {
    admin.listStaffApplications.mockResolvedValue({ results: [full], count: 1 });
    admin.downloadApplicationDocument.mockResolvedValue(undefined);
    render(<ApplicationsClient />);

    await userEvent.click(await screen.findByRole("button", { name: "Details for Kuyash Foods" }));
    await userEvent.click(screen.getByRole("button", { name: "Download CAC certificate (cac.pdf)" }));

    expect(admin.downloadApplicationDocument).toHaveBeenCalledWith("a1", "d1", "cac.pdf");
  });

  it("offers claim, approve and reject on a pending application", async () => {
    admin.listStaffApplications.mockResolvedValue({ results: [full], count: 1 });
    render(<ApplicationsClient />);

    expect(await screen.findByRole("button", { name: /^claim$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^approve$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^reject$/i })).toBeInTheDocument();
  });

  it("leaves another reviewer's application alone", async () => {
    withAuthEmail("me@kuyash.example");
    admin.listStaffApplications.mockResolvedValue({
      results: [{ ...full, status: "UNDER_REVIEW", reviewed_by_email: "bola@kuyash.example" }],
      count: 1,
    });
    render(<ApplicationsClient />);

    expect(await screen.findByText(/being reviewed by bola@kuyash.example/i)).toBeInTheDocument();
    for (const name of [/^claim$/i, /^approve$/i, /^reject$/i]) {
      expect(screen.queryByRole("button", { name })).toBeNull();
    }
  });

  // An administrator since spec 24 (decision 2): staff review, only an
  // administrator approves or rejects. This was a member of staff before RB-6.
  it("lets the reviewer who claimed it decide, without claiming again", async () => {
    withAuthEmail("me@kuyash.example", "ADMIN");
    admin.listStaffApplications.mockResolvedValue({
      results: [{ ...full, status: "UNDER_REVIEW", reviewed_by_email: "me@kuyash.example" }],
      count: 1,
    });
    render(<ApplicationsClient />);

    expect(await screen.findByRole("button", { name: /^approve$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^reject$/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^claim$/i })).toBeNull();
  });

  it("shows the decision, not the actions, once decided", async () => {
    admin.listStaffApplications.mockResolvedValue({
      results: [{ ...full, status: "APPROVED", reviewed_by_email: "bola@kuyash.example",
        reviewed_at: "2026-12-09T12:00:00Z" }],
      count: 1,
    });
    render(<ApplicationsClient />);

    expect(await screen.findByText(/approved by bola@kuyash.example on 9 dec 2026/i)).toBeInTheDocument();
    for (const name of [/^claim$/i, /^approve$/i, /^reject$/i]) {
      expect(screen.queryByRole("button", { name })).toBeNull();
    }
    expect(screen.getByRole("button", { name: "Details for Kuyash Foods" })).toBeInTheDocument();
  });
});

describe("refunds are administrator-only", () => {
  /**
   * `StaffRefundView` uses `IsAdmin` while the rest of the orders screen is
   * `IsStaff`. The button is courtesy, not the control — but if it appears for
   * a warehouse hand, they get a 403 for doing what the screen invited, which
   * reads as a broken back office rather than as a permission boundary.
   */
  const paidOrder = {
    id: "1",
    order_number: "KF-1001",
    status: "PROCESSING",
    payment_status: "PAID",
    currency: "NGN",
    grand_total: "7500.00",
    item_count: 2,
    placed_at: "2026-08-01T10:00:00Z",
  };

  it("offers the control to an administrator", async () => {
    admin.listStaffOrders.mockResolvedValue({ results: [paidOrder], count: 1 });

    render(<OrdersClient />);

    expect(await screen.findByRole("button", { name: /refund/i })).toBeInTheDocument();
  });

  it("hides it from staff, who the API would refuse", async () => {
    auth = { ...auth, user: { role: "STAFF", abilities: abilitiesOf("STAFF"), apps: appsOf("STAFF") } };
    admin.listStaffOrders.mockResolvedValue({ results: [paidOrder], count: 1 });

    render(<OrdersClient />);

    // The row still renders — staff can still move the order along.
    expect(await screen.findByText("KF-1001")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /refund/i })).not.toBeInTheDocument();
  });

  /**
   * The values here are the real ones from `orders.models.PaymentStatus`, and
   * that matters more than it looks.
   *
   * This was first written with an invented `"PENDING"` and passed while the
   * screen was offering a refund on every order in the queue — the check was
   * `/paid/i`, and **"UNPAID" contains "paid"**. A test using a status the
   * server never sends cannot catch a bug about the statuses it does.
   */
  it.each([
    ["UNPAID", false],
    ["AUTHORIZED", false],
    ["FAILED", false],
    ["REFUNDED", false],
    ["PAID", true],
    ["PARTIALLY_REFUNDED", true],
  ])("payment_status %s -> refund offered: %s", async (payment_status, offered) => {
    admin.listStaffOrders.mockResolvedValue({
      results: [{ ...paidOrder, payment_status }],
      count: 1,
    });

    render(<OrdersClient />);

    expect(await screen.findByText("KF-1001")).toBeInTheDocument();
    const button = screen.queryByRole("button", { name: /refund/i });
    if (offered) expect(button).toBeInTheDocument();
    else expect(button).not.toBeInTheDocument();
  });
});

describe("the blog's three states come from one date", () => {
  /**
   * Draft, scheduled and live are derived from `published_at` alone — there is
   * no boolean beside it that could disagree. If these labels ever stop
   * matching what the public queryset does, a post reads as live in the back
   * office while nobody outside can see it, which is the failure the whole
   * single-field design exists to prevent.
   */
  const base = {
    id: "p1",
    slug: "a-post",
    title: "A post",
    excerpt: "…",
    body: "",
    category: "CROPS",
    cover_image: "",
    author_name: "Ejiro",
    author_role: "",
    read_minutes: 4,
    is_featured: false,
    is_popular: false,
  };

  it("calls an empty date a draft, a future one scheduled, and a past one live", async () => {
    const future = new Date(Date.now() + 7 * 864e5).toISOString();
    const past = new Date(Date.now() - 7 * 864e5).toISOString();

    admin.listStaffPosts.mockResolvedValue({
      count: 3,
      results: [
        { ...base, id: "1", slug: "draft", title: "Draft one", published_at: null },
        { ...base, id: "2", slug: "sched", title: "Scheduled one", published_at: future },
        { ...base, id: "3", slug: "live", title: "Live one", published_at: past },
      ],
    });

    render(<BlogAdminClient />);

    expect(await screen.findByText("Draft one")).toBeInTheDocument();
    expect(screen.getByText("Draft")).toBeInTheDocument();
    expect(screen.getByText("Scheduled")).toBeInTheDocument();
    expect(screen.getByText("Live")).toBeInTheDocument();
  });

  it("is on AdminTable, each post a card on a phone with its actions (BF-3)", async () => {
    admin.listStaffPosts.mockResolvedValue({
      count: 1,
      results: [{ ...base, published_at: new Date(Date.now() - 864e5).toISOString() }],
    });
    render(<BlogAdminClient />);

    const table = await expectOnAdminTable("Posts", ["Title", "Category", "Author", "State", "Date", "Actions"]);
    for (const name of ["View A post on the site", "Unpublish", "Edit A post", "Delete A post"]) {
      expect(within(table).getByRole(name.startsWith("View") ? "link" : "button", { name })).toBeInTheDocument();
    }
  });

  it("only links to the public page for a post the public can reach", async () => {
    admin.listStaffPosts.mockResolvedValue({
      count: 2,
      results: [
        { ...base, id: "1", slug: "hidden", title: "Draft one", published_at: null },
        {
          ...base,
          id: "2",
          slug: "visible",
          title: "Live one",
          published_at: new Date(Date.now() - 864e5).toISOString(),
        },
      ],
    });

    render(<BlogAdminClient />);

    // A "view on site" link for a draft is a 404, which reads as a bug.
    expect(await screen.findByText("Live one")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /view live one on the site/i })).toHaveAttribute(
      "href",
      "/blog/visible",
    );
    expect(screen.queryByRole("link", { name: /view draft one on the site/i })).toBeNull();
  });

  it("deletes a post only after confirming in a dialog; Cancel deletes nothing (BO-4)", async () => {
    admin.deletePost.mockResolvedValue(undefined);
    admin.listStaffPosts.mockResolvedValue({
      count: 1,
      results: [{ ...base, title: "Live one", published_at: new Date(Date.now() - 864e5).toISOString() }],
    });
    render(<BlogAdminClient />);
    const button = await screen.findByRole("button", { name: "Delete Live one" });

    await userEvent.click(button);
    let dialog = screen.getByRole("dialog", { name: "Delete post" });
    // A published post's warning says what breaks, as the old confirm() did.
    expect(dialog).toHaveTextContent(
      "Delete “Live one”? It is published, so any link to it will stop working. " +
        "Turning it back into a draft hides it without breaking those links.",
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(admin.deletePost).not.toHaveBeenCalled();

    await userEvent.click(button);
    dialog = screen.getByRole("dialog", { name: "Delete post" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete post" }));
    await waitFor(() => expect(admin.deletePost).toHaveBeenCalledWith("a-post"));
  });

  it("asks more briefly before deleting a draft", async () => {
    admin.listStaffPosts.mockResolvedValue({
      count: 1,
      results: [{ ...base, title: "Draft one", published_at: null }],
    });
    render(<BlogAdminClient />);

    await userEvent.click(await screen.findByRole("button", { name: "Delete Draft one" }));
    expect(screen.getByRole("dialog", { name: "Delete post" })).toHaveTextContent("Delete the draft “Draft one”?");
  });

  it("reads the paginated envelope rather than a bare array", async () => {
    // `/staff/blog/` is paginated. Typing it as an array is not a type error
    // at the network boundary — it is a silently empty screen.
    admin.listStaffPosts.mockResolvedValue({
      count: 1,
      results: [{ ...base, title: "From results", published_at: null }],
    });

    render(<BlogAdminClient />);

    expect(await screen.findByText("From results")).toBeInTheDocument();
  });
});
