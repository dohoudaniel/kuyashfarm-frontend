"use client";

import { useEffect } from "react";
import Link from "next/link";
import { BookOpen, RotateCcw } from "lucide-react";

import { reportCrash } from "@/lib/observability/browser";

export default function ClassError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reportCrash(error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4 pt-20">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-brand/10">
          <BookOpen className="h-7 w-7 text-brand" />
        </div>
        <h2 className="mb-3 font-serif text-2xl font-bold text-ink">
          Couldn&apos;t load this class
        </h2>
        <p className="mb-8 font-sans text-sm leading-relaxed text-body">
          We had trouble loading this lesson. Please try again or go back to the Academy.
        </p>
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <button
            onClick={reset}
            className="inline-flex items-center gap-2 rounded-full bg-brand px-6 py-2.5 font-sans text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
          >
            <RotateCcw className="h-4 w-4" />
            Try again
          </button>
          <Link
            href="/academy"
            className="inline-flex items-center gap-2 rounded-full border border-border px-6 py-2.5 font-sans text-sm font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
          >
            Back to Academy
          </Link>
        </div>
      </div>
    </div>
  );
}
