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

import { useCallback, useEffect, useState } from "react";
import { Loader2, Mail } from "lucide-react";

import { ApiError } from "@/lib/api/client";
import {
  getEmailDiagnostics,
  getStaffHealth,
  listReconciliationReports,
  sendTestEmail,
  type EmailDiagnostics,
  type ReconciliationReport,
  type StaffHealth,
} from "@/lib/api/admin";
import { useAuth } from "@/lib/context/AuthContext";

function failure(caught: unknown, fallback: string): string {
  return caught instanceof ApiError ? caught.message : fallback;
}

function Panel({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-2xl bg-white p-6 shadow-sm">
      <h2 id={id} className="mb-4 font-semibold text-gray-900">{title}</h2>
      {children}
    </section>
  );
}

function Loading() {
  return (
    <p className="flex items-center gap-2 text-sm text-gray-500">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading…
    </p>
  );
}

function Problem({ text }: { text: string }) {
  return <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{text}</p>;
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
        <div className="space-y-3 text-sm text-gray-700">
          <p>
            {health.database === "up" ? "The database is up" : "The database is down"}. API version{" "}
            {health.version}.
          </p>
          {!health.schema.correct && (
            <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-red-800">
              The API is reading schema “{health.schema.actual ?? "none"}”, not “{health.schema.expected}”.
              Data written now is going to the wrong place. Check DB_SCHEMA on the host.
            </p>
          )}
          <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-[max-content_1fr]">
            <dt className="text-gray-500">Your address, as the API sees it</dt>
            <dd className="font-mono">{health.client_ip}</dd>
            <dt className="text-gray-500">Proxies trusted</dt>
            <dd className="font-mono">{health.num_proxies}</dd>
          </dl>
          <p className="text-xs text-gray-500">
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
        <div className="space-y-4 text-sm">
          <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-[max-content_1fr]">
            {flatten(settings).map(([key, value]) => (
              <div key={key} className="contents">
                <dt className="font-mono text-xs text-gray-500">{key}</dt>
                <dd className="break-all font-mono text-xs text-gray-800">{value}</dd>
              </div>
            ))}
          </dl>
          {sent &&
            (sent.ok ? (
              <p className="rounded-lg bg-green-50 px-4 py-3 text-green-800">
                Test email accepted by the provider for {sent.recipient}. {sent.note}
              </p>
            ) : (
              <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-red-800">
                The provider refused the test email to {sent.recipient}: {sent.error_type}: {sent.error}
              </p>
            ))}
        </div>
      ) : null}
      <button type="button" onClick={() => void test()} disabled={sending}
        className="mt-4 flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-secondary disabled:opacity-60">
        {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Mail className="h-4 w-4" aria-hidden />}
        Send me a test email
      </button>
    </Panel>
  );
}

function ReconciliationPanel() {
  const [reports, setReports] = useState<ReconciliationReport[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setReports((await listReconciliationReports()).results);
    } catch (caught) {
      setError(failure(caught, "Could not load the reconciliation reports."));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Panel id="reconciliation-heading" title="Paystack reconciliation">
      <p className="mb-4 text-sm text-gray-600">
        Each night the API compares the day&apos;s Paystack charges and refunds with its own
        records. A day with findings needs someone to look at those payments.
      </p>
      {error ? (
        <Problem text={error} />
      ) : !reports ? (
        <Loading />
      ) : reports.length === 0 ? (
        <p className="text-sm text-gray-600">No reports yet.</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {reports.map((report) => (
            <li key={report.day} className="py-3 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium text-gray-900">
                  {new Date(`${report.day}T12:00:00`).toLocaleDateString("en-NG", { dateStyle: "medium" })}
                </span>
                <span className="text-gray-600">
                  {report.transactions_checked} charge{report.transactions_checked === 1 ? "" : "s"},{" "}
                  {report.refunds_checked} refund{report.refunds_checked === 1 ? "" : "s"} checked ·{" "}
                  {report.findings.length === 0 ? (
                    <span className="text-green-700">matched</span>
                  ) : (
                    <span className="font-semibold text-red-700">
                      {report.findings.length} finding{report.findings.length === 1 ? "" : "s"}
                    </span>
                  )}
                </span>
              </div>
              {report.findings.length > 0 && (
                <table className="mt-2 w-full text-xs">
                  <thead className="text-left text-gray-500">
                    <tr>
                      <th className="py-1 pr-3">What</th>
                      <th className="py-1 pr-3">Reference</th>
                      <th className="py-1">Detail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.findings.map((f, i) => (
                      <tr key={`${f.reference}-${i}`} className="align-top">
                        <td className="py-1 pr-3 text-red-800">{f.kind}</td>
                        <td className="py-1 pr-3 font-mono">{f.reference}</td>
                        <td className="py-1 text-gray-700">{f.detail}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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
        <h1 className="text-2xl font-bold text-gray-900">System</h1>
        <p className="text-sm text-gray-600">Health, email delivery and payment reconciliation.</p>
      </header>
      {user?.role !== "ADMIN" ? (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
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
