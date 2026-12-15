import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";

/**
 * The business application pages and an application already made (P8-D-2).
 *
 * Both pages showed the empty form to everybody signed in. A verified
 * distributor filled it in and was told "This account is already verified.",
 * and a pending applicant would have been told "You already have an
 * application of this type under review." Both refusals came from the API
 * (`applications/services.py`) after the whole form was filled in, in a
 * message at the top of the form, some 3,000 px above the button.
 */

const api = {
  myApplications: vi.fn(),
  submitApplication: vi.fn(),
};

vi.mock("@kuyash/api/applications", async (original) => ({
  ...(await original<typeof import("@kuyash/api/applications")>()),
  listStates: () => Promise.resolve([]),
  listTiers: () => Promise.resolve([]),
  myApplications: () => api.myApplications(),
  submitApplication: (...a: unknown[]) => api.submitApplication(...a),
}));

// One user object per account, as the real context gives: the form's prefill
// effect depends on `user`, so a fresh object each render re-renders forever.
const RETAIL = {
  full_name: "Amaka Eze",
  email: "amaka@example.com",
  phone: "08031234567",
  account_type: "RETAIL",
};
const VERIFIED_DISTRIBUTOR = { ...RETAIL, account_type: "DISTRIBUTOR_VERIFIED" };
const PENDING_WHOLESALE = { ...RETAIL, account_type: "WHOLESALE_PENDING" };

const auth = { user: RETAIL as object, isAuthenticated: true, isLoading: false };
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/become-wholesaler",
}));

const { ApplicationForm } = await import("@/components/applications/ApplicationForm");

function application(overrides: Record<string, unknown>) {
  return {
    id: "a1",
    application_type: "WHOLESALE",
    status: "PENDING",
    business_name: "Eze Provisions",
    states: [],
    documents: [],
    computed_tier: null,
    decision_reason: "",
    submitted_at: "2026-12-10T10:00:00Z",
    reviewed_at: null,
    ...overrides,
  };
}

describe("the application pages, for an account that has applied", () => {
  beforeEach(() => {
    auth.user = RETAIL;
    api.myApplications.mockReset().mockResolvedValue([]);
    api.submitApplication.mockReset();
  });

  it("tells a verified distributor they are verified instead of offering the form", async () => {
    auth.user = VERIFIED_DISTRIBUTOR;
    api.myApplications.mockResolvedValue([
      application({ application_type: "DISTRIBUTOR", status: "APPROVED" }),
    ]);
    render(<ApplicationForm applicationType="DISTRIBUTOR" />);

    expect(await screen.findByText(/already a verified distributor/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /submit application/i })).not.toBeInTheDocument();
  });

  it("tells a verified account on the other page that it cannot apply again", async () => {
    auth.user = VERIFIED_DISTRIBUTOR;
    render(<ApplicationForm applicationType="WHOLESALE" />);

    expect(await screen.findByText(/already verified as a distributor/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /submit application/i })).not.toBeInTheDocument();
  });

  it("shows an application under review instead of the form, with a way to follow it", async () => {
    auth.user = PENDING_WHOLESALE;
    api.myApplications.mockResolvedValue([application({ status: "UNDER_REVIEW" })]);
    render(<ApplicationForm applicationType="WHOLESALE" />);

    expect(await screen.findByText(/Eze Provisions/)).toBeInTheDocument();
    expect(screen.getByText(/being reviewed/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /your profile/i })).toHaveAttribute("href", "/profile");
    expect(screen.queryByRole("button", { name: /submit application/i })).not.toBeInTheDocument();
  });

  it("offers the form again after a rejection", async () => {
    api.myApplications.mockResolvedValue([application({ status: "REJECTED" })]);
    render(<ApplicationForm applicationType="WHOLESALE" />);

    expect(await screen.findByRole("button", { name: /submit application/i })).toBeInTheDocument();
  });

  it("offers the form when the list cannot be read (the API still refuses a duplicate)", async () => {
    api.myApplications.mockRejectedValue(new Error("offline"));
    render(<ApplicationForm applicationType="WHOLESALE" />);

    expect(await screen.findByRole("button", { name: /submit application/i })).toBeInTheDocument();
  });

  it("puts a refusal from the API next to the button, announced", async () => {
    api.submitApplication.mockRejectedValue(
      new ApiError("You already have an application of this type under review.", 400, {
        application_type: ["You already have an application of this type under review."],
      }),
    );
    render(<ApplicationForm applicationType="WHOLESALE" />);

    const submit = await screen.findByRole("button", { name: /submit application/i });
    await userEvent.type(screen.getByLabelText(/registered business name/i), "Eze Provisions");
    await userEvent.type(screen.getByLabelText(/business address/i), "12 Market Road, Lafia");
    await userEvent.click(submit);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/already have an application/i);
    // After the last field and before the button, not at the top of the form.
    const lastField = screen.getByLabelText(/trade references/i);
    expect(lastField.compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(alert.compareDocumentPosition(submit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
