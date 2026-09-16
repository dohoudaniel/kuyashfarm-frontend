"use client";

/**
 * Error boundary for anything that throws outside a more specific boundary.
 *
 * Keep this alongside the route when moving it — losing it turns a failed
 * request into a crash rather than a recoverable message.
 */
import Link from "next/link";

import { ErrorReference } from "@/components/ui/ErrorReference";
import { useReportedError } from "@/lib/monitoring/report";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // Reports to Sentry and returns something the visitor can quote.
  const reference = useReportedError(error, "root");

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
          <AlertTriangle className="h-7 w-7 text-primary" />
        </div>
        <h1 className="mb-3 font-serif text-2xl font-bold text-gray-900">
          Something went wrong
        </h1>
        <p className="mb-8 font-sans text-sm leading-relaxed text-gray-500">
          An unexpected error occurred. Please try again or return to the
          homepage.
        </p>
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <button
            onClick={reset}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 font-sans text-sm font-semibold text-white transition-colors hover:bg-secondary"
          >
            <RotateCcw className="h-4 w-4" />
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-gray-200 px-6 py-2.5 font-sans text-sm font-semibold text-gray-700 transition-colors hover:border-primary hover:text-primary"
          >
            Go home
          </Link>
        </div>
        <ErrorReference reference={reference} />
      </div>
    </div>
  );
}
