"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";

import { reportCrash } from "@kuyash/config/observability/browser";
import { Button } from "@kuyash/ui/Button";

/** A screen crashed (A4 FE-17). Shown inside the back office, menu and all. */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportCrash(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto max-w-md py-16 text-center">
      <AlertTriangle aria-hidden className="mx-auto mb-4 h-8 w-8 text-tone-danger" />
      <h1 className="text-h3 font-semibold text-ink">Something went wrong</h1>
      <p className="mt-2 text-small text-body">
        This screen could not be shown. Try again. Before repeating something you had just saved, check whether it
        went through.
      </p>
      {error.digest && <p className="mt-2 text-caption text-body">Error code: {error.digest}</p>}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button size="sm" onClick={reset}>
          Try again
        </Button>
        <Button href="/" size="sm" variant="secondary">
          Back to the dashboard
        </Button>
      </div>
    </div>
  );
}
