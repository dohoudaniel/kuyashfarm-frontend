/**
 * The reference an error page shows, so a customer's report can be found.
 *
 * "It broke at checkout" cannot be searched. A reference can: it is the Sentry
 * event ID when reporting is on, the API's request ID when the failure was an
 * API call, or Next's server digest — each of which finds the stack trace or
 * the log lines for exactly this failure.
 *
 * Renders nothing when there is nothing to quote, rather than an invented
 * value that would send support looking for an incident that does not exist.
 */
export function ErrorReference({ reference }: { reference: string | null }) {
  if (!reference) return null;

  return (
    <p className="mt-6 font-sans text-xs text-gray-400">
      If this keeps happening, contact us and quote reference{" "}
      <code className="select-all rounded bg-gray-100 px-1.5 py-0.5 font-mono text-gray-600">
        {reference}
      </code>
    </p>
  );
}
