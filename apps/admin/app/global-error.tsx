"use client";

import { useEffect } from "react";

import { reportCrash } from "@kuyash/config/observability/browser";
import "@kuyash/theme/globals.css";

/**
 * The back office itself crashed, menu included (A4 FE-17). It replaces the
 * root layout, so it brings its own page, and a plain link: only a full load
 * is sure to start again.
 */
export default function AdminGlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Nothing else will: it replaces the whole app.
    reportCrash(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="bg-canvas font-sans antialiased">
        <title>Something went wrong | Kuyash back office</title>
        <main className="mx-auto max-w-md px-4 py-24 text-center">
          <h1 className="text-h3 font-semibold text-ink">Something went wrong</h1>
          <p className="mt-2 text-small text-body">
            The back office could not be shown. Try again. Before repeating something you had just saved, check
            whether it went through.
          </p>
          {error.digest && <p className="mt-2 text-caption text-body">Error code: {error.digest}</p>}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-11 items-center rounded-input bg-action px-4 text-small font-semibold text-white"
            >
              Try again
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full load, on purpose */}
            <a
              href="/"
              className="inline-flex min-h-11 items-center rounded-input border border-control px-4 text-small font-semibold text-ink"
            >
              Back to the dashboard
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
