import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";
import { abilitiesOf, appsOf } from "./accounts";

/**
 * The System screen (Phase 4 task 4; A1 section 8), administrators only.
 *
 * Three admin endpoints had no screen, and all three answer questions an
 * administrator has to be able to ask without a terminal:
 *
 *  * `staff/health/` — is the database up, and is the address the rate
 *    limits see the caller's own (Phase 2's B7 check on the real host);
 *  * `staff/diagnostics/email/` — why did that email not arrive, with a test
 *    message to yourself;
 *  * `staff/payments/reconciliation/` — the daily comparison of Paystack's
 *    records with ours (Phase 1, spec section 9).
 */

const admin = {
  getStaffHealth: vi.fn(),
  getEmailDiagnostics: vi.fn(),
  sendTestEmail: vi.fn(),
  listReconciliationReports: vi.fn(),
};
vi.mock("@kuyash/api/admin", () =>
  Object.fromEntries(
    Object.keys(admin).map((name) => [
      name,
      (...a: unknown[]) => (admin as Record<string, (...x: unknown[]) => unknown>)[name]!(...a),
    ]),
  ),
);

let role = "ADMIN";
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ isLoading: false, isAuthenticated: true, isBackOffice: true, user: { role, abilities: abilitiesOf(role), apps: appsOf(role) } }),
}));

const SystemClient = (await import("@kuyash/backoffice/system/SystemClient")).default;

function page(results: unknown[]) {
  return { results, count: results.length, page: 1, pages: 1, next: null, previous: null };
}

beforeEach(() => {
  vi.clearAllMocks();
  role = "ADMIN";
  admin.getStaffHealth.mockResolvedValue({
    version: "1.0.0",
    database: "up",
    schema: { expected: "kuyash", actual: "kuyash", correct: true },
    client_ip: "102.89.1.2",
    num_proxies: 1,
  });
  admin.getEmailDiagnostics.mockResolvedValue({
    email_transport: "smtp",
    email_backend: "django.core.mail.backends.smtp.EmailBackend",
    default_from_email: "Kuyash Integrated Farm <noreply@kuyashfarm.com>",
    celery: { broker_reachable: true },
  });
  admin.listReconciliationReports.mockResolvedValue(
    page([
      { day: "2026-12-06", findings: [], transactions_checked: 12, refunds_checked: 1, updated_at: "2026-12-07T01:00:00Z" },
      {
        day: "2026-12-05",
        findings: [{ kind: "amount-mismatch", reference: "KF-1001-01", detail: "Paystack 12,500.00; ours 12,000.00" }],
        transactions_checked: 9,
        refunds_checked: 0,
        updated_at: "2026-12-06T01:00:00Z",
      },
    ]),
  );
});

describe("service health", () => {
  it("shows the database state and the address the rate limits see", async () => {
    render(<SystemClient />);
    const health = await screen.findByRole("region", { name: /service health/i });

    expect(await within(health).findByText(/database is up/i)).toBeInTheDocument();
    expect(within(health).getByText("102.89.1.2")).toBeInTheDocument();
    expect(within(health).getByText(/your own public address/i)).toBeInTheDocument();
  });

  it("warns when the schema is wrong", async () => {
    admin.getStaffHealth.mockResolvedValue({
      version: "1.0.0",
      database: "up",
      schema: { expected: "kuyash", actual: "public", correct: false },
      client_ip: "10.0.0.1",
      num_proxies: 1,
    });
    render(<SystemClient />);
    const health = await screen.findByRole("region", { name: /service health/i });

    expect(await within(health).findByRole("alert")).toHaveTextContent(/public.*kuyash|kuyash.*public/i);
  });
});

describe("email", () => {
  it("shows the configuration as the server sees it", async () => {
    render(<SystemClient />);
    const email = await screen.findByRole("region", { name: /email/i });

    expect(await within(email).findByText(/noreply@kuyashfarm\.com/)).toBeInTheDocument();
    expect(within(email).getByText(/broker_reachable/)).toBeInTheDocument();
  });

  it("sends a test to the administrator and reports the provider's answer", async () => {
    admin.sendTestEmail.mockResolvedValue({ sent: { ok: true, recipient: "ada@kuyashfarm.com", note: "Accepted by the provider." } });
    render(<SystemClient />);
    const email = await screen.findByRole("region", { name: /email/i });

    await userEvent.click(within(email).getByRole("button", { name: /send me a test email/i }));
    await waitFor(() => expect(admin.sendTestEmail).toHaveBeenCalled());
    expect(await within(email).findByText(/accepted.*ada@kuyashfarm\.com|ada@kuyashfarm\.com.*accepted/i)).toBeInTheDocument();
  });

  it("shows the provider's refusal", async () => {
    admin.sendTestEmail.mockResolvedValue({
      sent: { ok: false, recipient: "ada@kuyashfarm.com", error_type: "SMTPAuthenticationError", error: "535 bad credentials" },
    });
    render(<SystemClient />);
    const email = await screen.findByRole("region", { name: /email/i });

    await userEvent.click(within(email).getByRole("button", { name: /send me a test email/i }));
    expect(await within(email).findByRole("alert")).toHaveTextContent(/535 bad credentials/);
  });
});

describe("Paystack reconciliation", () => {
  it("lists each day, and the findings of a day that did not match", async () => {
    render(<SystemClient />);
    const rec = await screen.findByRole("region", { name: /reconciliation/i });

    expect(await within(rec).findByText(/12 charges, 1 refund/i)).toBeInTheDocument();
    expect(within(rec).getByText(/matched/i)).toBeInTheDocument();
    expect(within(rec).getByText("KF-1001-01")).toBeInTheDocument();
    expect(within(rec).getByText(/amount-mismatch/i)).toBeInTheDocument();
    expect(within(rec).getByText(/12,500\.00; ours 12,000\.00/)).toBeInTheDocument();
  });

  it("shows a failure rather than an empty history", async () => {
    admin.listReconciliationReports.mockRejectedValue(new ApiError("Server error", 500));
    render(<SystemClient />);
    const rec = await screen.findByRole("region", { name: /reconciliation/i });

    expect(await within(rec).findByText(/server error/i)).toBeInTheDocument();
    expect(within(rec).queryByText(/no reports yet/i)).not.toBeInTheDocument();
  });
});

describe("access", () => {
  it("is for administrators: staff are told so and nothing is requested", async () => {
    role = "STAFF";
    render(<SystemClient />);

    expect(await screen.findByText(/administrators only/i)).toBeInTheDocument();
    expect(admin.getStaffHealth).not.toHaveBeenCalled();
    expect(admin.getEmailDiagnostics).not.toHaveBeenCalled();
    expect(admin.listReconciliationReports).not.toHaveBeenCalled();
  });
});
