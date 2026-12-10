"use client";

/**
 * System: the questions an administrator must be able to answer without a
 * terminal (Phase 4 task 4; A1 section 8). Three admin-only endpoints had no
 * screen:
 *
 *  * `staff/health/`: is the database up and on the right schema, and is the
 *    address the rate limits see this administrator's own (Phase 2, B7);
 *  * `staff/diagnostics/email/`: why did an email not arrive, with a test
 *    message to yourself;
 *  * `staff/payments/reconciliation/`: each day's comparison of Paystack's
 *    records with ours (Phase 1, spec section 9).
 *
 * Staff are told it is for administrators and nothing is requested: the API
 * would refuse, and a screen of 403s reads as a broken system.
 */

import { useEffect, useState } from "react";
import { Loader2, Mail } from "lucide-react";

import { ApiError } from "@kuyash/api/client";
import {
  getEmailDiagnostics,
  getStaffHealth,
  listReconciliationReports,
  sendTestEmail,
  type EmailDiagnostics,
  type ReconciliationReport,
  type StaffHealth,
} from "@kuyash/api/admin";
import { Button } from "@kuyash/ui/Button";
import { useAuth } from "@kuyash/auth/AuthContext";
import { holds } from "@kuyash/auth/abilities";

function failure(caught: unknown, fallback: string): string {
  return caught instanceof ApiError ? caught.message : fallback;
}

function Panel({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-card bg-white p-6 shadow-card">
      <h2 id={id} className="mb-4 text-lead font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function Loading() {
  return (
    <p role="status" className="flex items-center gap-2 text-small text-body">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading…
    </p>
  );
}

function Problem({ text }: { text: string }) {
  return <p className="rounded-input bg-tone-danger-bg px-4 py-3 text-small text-tone-danger">{text}</p>;
}

/** Nested settings as `a.b: value` rows. The shape depends on the transport. */
function flatten(value: unknown, prefix = ""): [string, string][] {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, inner]) =>
      flatten(inner, prefix ? `${prefix}.${key}` : key),
    );
  }
  return [[prefix, value === null || value === undefined ? "—" : String(value)]];
}

function HealthPanel() {
  const [health, setHealth] = useState<StaffHealth | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getStaffHealth().then(setHealth, (caught) => setError(failure(caught, "Could not reach the API.")));
  }, []);

  return (
    <Panel id="health-heading" title="Service health">
      {error ? (
        <Problem text={error} />
      ) : !health ? (
        <Loading />
      ) : (
        <div className="space-y-3 text-small text-ink">
          <p>
            {health.database === "up" ? "The database is up" : "The database is down"}. API version{" "}
            {health.version}.
          </p>
          {!health.schema.correct && (
            <p role="alert" className="rounded-input bg-tone-danger-bg px-4 py-3 text-tone-danger">
              The API is reading schema “{health.schema.actual ?? "none"}”, not “{health.schema.expected}”.
              Data written now is going to the wrong place. Check DB_SCHEMA on the host.
            </p>
          )}
          <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-[max-content_1fr]">
            <dt className="text-body">Your address, as the API sees it</dt>
            <dd className="font-code">{health.client_ip}</dd>
            <dt className="text-body">Proxies trusted</dt>
            <dd>{health.num_proxies}</dd>
          </dl>
          <p className="text-caption text-body">
            The address above should be your own public address. If it is the server&apos;s or the
            proxy&apos;s, every visitor shares one rate limit; ask whoever runs the server to check
            NUM_PROXIES.
          </p>
        </div>
      )}
    </Panel>
  );
}

function EmailPanel() {
  const [report, setReport] = useState<EmailDiagnostics | null>(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    getEmailDiagnostics().then(setReport, (caught) => setError(failure(caught, "Could not load the email settings.")));
  }, []);

  async function test() {
    setSending(true);
    setError("");
    try {
      setReport(await sendTestEmail());
    } catch (caught) {
      setError(failure(caught, "Could not send the test."));
    } finally {
      setSending(false);
    }
  }

  const { sent, ...settings } = report ?? {};

  return (
    <Panel id="email-heading" title="Email">
      {error && <Problem text={error} />}
      {!report && !error ? (
        <Loading />
      ) : report ? (
        <div className="space-y-4 text-small">
          <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-[max-content_1fr]">
            {flatten(settings).map(([key, value]) => (
              <div key={key} className="contents">
                <dt className="font-code text-caption text-body">{key}</dt>
                <dd className="break-all font-code text-caption text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          {sent &&
            (sent.ok ? (
              <p className="rounded-input bg-tone-success-bg px-4 py-3 text-tone-success">
                Test email accepted by the provider for {sent.recipient}. {sent.note}
              </p>
            ) : (
              <p role="alert" className="rounded-input bg-tone-danger-bg px-4 py-3 text-tone-danger">
                The provider refused the test email to {sent.recipient}: {sent.error_type}: {sent.error}
              </p>
            ))}
        </div>
      ) : null}
      <Button size="sm" className="mt-4" onClick={() => void test()} disabled={sending}>
        {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Mail className="h-4 w-4" aria-hidden />}
        Send me a test email
      </Button>
    </Panel>
  );
}

function ReconciliationPanel() {
  const [reports, setReports] = useState<ReconciliationReport[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    listReconciliationReports().then(
      (page) => setReports(page.results),
      (caught) => setError(failure(caught, "Could not load the reconciliation reports.")),
    );
  }, []);

  return (
    <Panel id="reconciliation-heading" title="Paystack reconciliation">
      <p className="mb-4 text-small text-body">
        Each night the API compares the day&apos;s Paystack charges and refunds with its own
        records. A day with findings needs someone to look at those payments.
      </p>
      {error ? (
        <Problem text={error} />
      ) : !reports ? (
        <Loading />
      ) : reports.length === 0 ? (
        <p className="text-small text-body">No reports yet.</p>
      ) : (
        <ul className="divide-y divide-border">
          {reports.map((report) => (
            <li key={report.day} className="py-3 text-small">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium text-ink">
                  {new Date(`${report.day}T12:00:00`).toLocaleDateString("en-NG", { dateStyle: "medium" })}
                </span>
                <span className="text-body">
                  {report.transactions_checked} charge{report.transactions_checked === 1 ? "" : "s"},{" "}
                  {report.refunds_checked} refund{report.refunds_checked === 1 ? "" : "s"} checked ·{" "}
                  {report.findings.length === 0 ? (
                    <span className="font-medium text-tone-success">matched</span>
                  ) : (
                    <span className="font-semibold text-tone-danger">
                      {report.findings.length} finding{report.findings.length === 1 ? "" : "s"}
                    </span>
                  )}
                </span>
              </div>
              {report.findings.length > 0 && (
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full text-caption">
                    <thead className="text-left text-label">
                      <tr>
                        <th className="py-1 pr-3">What</th>
                        <th className="py-1 pr-3">Reference</th>
                        <th className="py-1">Detail</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.findings.map((f, i) => (
                        <tr key={`${f.reference}-${i}`} className="align-top">
                          <td className="py-1 pr-3 text-tone-danger">{f.kind}</td>
                          <td className="py-1 pr-3 font-code">{f.reference}</td>
                          <td className="py-1 text-ink">{f.detail}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export default function SystemClient() {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-h3 font-semibold text-ink">System</h1>
        <p className="mt-1 text-small text-body">Health, email delivery and payment reconciliation.</p>
      </header>
      {!holds(user, "system.view") ? (
        <p className="rounded-input bg-tone-warning-bg px-4 py-3 text-small text-tone-warning">
          This screen is for administrators only.
        </p>
      ) : (
        <>
          <HealthPanel />
          <EmailPanel />
          <ReconciliationPanel />
        </>
      )}
    </div>
  );
}
