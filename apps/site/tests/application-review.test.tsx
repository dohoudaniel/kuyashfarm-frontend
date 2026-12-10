import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { abilitiesOf } from "./accounts";

/**
 * Reviewing a wholesale or distributor application, against the API's real
 * request shapes.
 *
 * The screen sent `{decision_reason, review_notes}` to reject and
 * `{review_notes}` to approve. The API reads `{reason}` (required) and
 * `{notes}` (`RejectRequest`, `ReviewRequest` in lib/api/schema.d.ts), so
 * every rejection came back 400 and the application stayed open, and every
 * approval note was dropped. `tests/admin.test.tsx` mocked these functions,
 * so it checked the screen against the client's own idea of the API and
 * passed throughout. These tests mock one level lower, at the HTTP client,
 * and assert the body that is actually sent.
 *
 * On rejection the API stores the reason in `review_notes`, emails it to the
 * applicant and shows it to them as `decision_reason`. There is no internal
 * note on a rejection, so the screen must not ask for one (it was discarded)
 * or label the reason "internal".
 */

const post = vi.fn();
const get = vi.fn();

vi.mock("@kuyash/api/client", async (original) => ({
  ...(await original<typeof import("@kuyash/api/client")>()),
  apiClient: {
    get: (...a: unknown[]) => get(...a),
    post: (...a: unknown[]) => post(...a),
  },
}));

// The signed-in reviewer, who claimed the application below (AR-3: only the
// reviewer who claimed one may decide it). An administrator: since spec 24
// (decision 2, 10 December 2026) staff review and only an administrator
// approves or rejects. This test used a member of staff before RB-6.
let reviewerRole = "ADMIN";
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({
    user: { role: reviewerRole, email: "reviewer@kuyash.example", abilities: abilitiesOf(reviewerRole) },
  }),
}));

const { approveApplication, rejectApplication } = await import("@kuyash/api/admin");
const ApplicationsClient = (await import("@kuyash/backoffice/applications/ApplicationsClient")).default;

/** Shaped as `StaffApplicationSerializer` returns it. */
const application = {
  id: "a1",
  application_type: "DISTRIBUTOR",
  status: "UNDER_REVIEW",
  business_name: "Kuyash Foods",
  business_address: "4 Karu Road",
  contact_person: "Ada Okoro",
  contact_email: "ada@example.com",
  contact_phone: "08039876543",
  computed_tier: { code: "TIER_2", name: "Tier 2" },
  decision_reason: "",
  review_notes: "",
  reviewed_by_email: "reviewer@kuyash.example",
  submitted_at: "2026-12-05T10:00:00Z",
  reviewed_at: null,
  states: [],
  documents: [],
  specialty_areas: [],
};

function page(results: unknown[]) {
  return { results, count: results.length, page: 1, pages: 1, next: null, previous: null };
}

beforeEach(() => {
  vi.clearAllMocks();
  reviewerRole = "ADMIN";
  post.mockResolvedValue(application);
  get.mockResolvedValue(page([application]));
});

describe("the requests", () => {
  it("rejects with the one field the API reads: reason", async () => {
    await rejectApplication("a1", "Your coverage is one state; we need three.");

    expect(post).toHaveBeenCalledWith("/staff/applications/a1/reject/", {
      reason: "Your coverage is one state; we need three.",
    });
  });

  it("approves with notes, not review_notes", async () => {
    await approveApplication("a1", "Checked CAC with the registry.");

    expect(post).toHaveBeenCalledWith("/staff/applications/a1/approve/", {
      notes: "Checked CAC with the registry.",
    });
  });
});

describe("the screen", () => {
  it("leaves approving and rejecting to an administrator (spec 24, decision 2)", async () => {
    reviewerRole = "STAFF";
    render(<ApplicationsClient />);
    expect(await screen.findByText("An administrator approves or rejects")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^approve$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^reject$/i })).not.toBeInTheDocument();
  });

  it("asks once for the reason, which the applicant reads, and sends it", async () => {
    render(<ApplicationsClient />);
    await userEvent.click(await screen.findByRole("button", { name: /^reject$/i }));

    // One field, and it says the applicant reads it. No second, "internal"
    // field: the API has nowhere to keep it. (BO-3: an inline form, not prompt().)
    const form = screen.getByRole("form", { name: /reject/i });
    const fields = within(form).getAllByRole("textbox");
    expect(fields).toHaveLength(1);
    expect(form.textContent).toMatch(/applicant/i);
    await userEvent.type(fields[0]!, "We need three states.");
    await userEvent.click(within(form).getByRole("button", { name: "Reject application" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/staff/applications/a1/reject/", {
        reason: "We need three states.",
      }),
    );
  });

  it("shows the submission date the API sends", async () => {
    render(<ApplicationsClient />);

    await screen.findByText("Kuyash Foods");
    expect(screen.queryByText(/invalid date/i)).not.toBeInTheDocument();
    expect(screen.getByText(new Date("2026-12-05T10:00:00Z").toLocaleDateString("en-NG"))).toBeInTheDocument();
  });

  it("does not call a rejection reason internal: the applicant was sent it", async () => {
    get.mockResolvedValue(
      page([{ ...application, status: "REJECTED", review_notes: "We need three states.", decision_reason: "We need three states." }]),
    );

    render(<ApplicationsClient />);

    const reason = await screen.findByText(/We need three states\./);
    expect(reason.textContent).not.toMatch(/internal/i);
    expect(reason.textContent).toMatch(/sent to the applicant/i);
  });

  it("still labels an approval note as internal", async () => {
    get.mockResolvedValue(page([{ ...application, status: "APPROVED", review_notes: "Checked CAC." }]));

    render(<ApplicationsClient />);

    expect((await screen.findByText(/Checked CAC\./)).textContent).toMatch(/internal/i);
  });
});
