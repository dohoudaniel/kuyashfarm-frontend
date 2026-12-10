"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // The root layout itself failed, so nothing else will report it.
    Sentry.captureException(error);
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, backgroundColor: "var(--cream)", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", minHeight: "100vh", alignItems: "center", justifyContent: "center", padding: "1rem" }}>
          <div style={{ maxWidth: "28rem", textAlign: "center" }}>
            <div style={{ width: "4rem", height: "4rem", borderRadius: "9999px", backgroundColor: "var(--brand-bg)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.5rem" }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="var(--brand)" strokeWidth="2" style={{ width: "1.75rem", height: "1.75rem" }}>
                <path d="M12 22V12M12 12C12 7 7 3 2 4c0 5 4 9 10 8M12 12c0-5 5-9 10-8-1 5-5 9-10 8" />
              </svg>
            </div>
            <p style={{ fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.2em", textTransform: "uppercase", color: "var(--muted)", marginBottom: "0.5rem" }}>
              Kuyash Integrated Farm
            </p>
            <h1 style={{ fontSize: "1.5rem", fontWeight: 700, color: "var(--dark)", marginBottom: "0.75rem" }}>
              Something went wrong
            </h1>
            <p style={{ fontSize: "0.875rem", lineHeight: 1.6, color: "var(--subtle)", marginBottom: "2rem" }}>
              An unexpected error occurred. Please try again or return to the homepage.
            </p>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.75rem" }}>
              <button
                onClick={reset}
                style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", borderRadius: "9999px", backgroundColor: "var(--brand)", padding: "0.625rem 1.5rem", fontSize: "0.875rem", fontWeight: 600, color: "white", border: "none", cursor: "pointer" }}
              >
                Try again
              </button>
              <Link
                href="/"
                style={{ display: "inline-flex", alignItems: "center", borderRadius: "9999px", border: "1px solid var(--border)", padding: "0.625rem 1.5rem", fontSize: "0.875rem", fontWeight: 600, color: "var(--subtle)", textDecoration: "none" }}
              >
                Go to homepage
              </Link>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
