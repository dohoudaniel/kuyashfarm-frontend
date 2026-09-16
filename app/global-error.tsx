"use client";

/**
 * The last boundary: errors thrown by the root layout itself.
 *
 * `app/error.tsx` cannot catch these, because it renders *inside* the root
 * layout — when the layout is what failed, there is nothing for it to render
 * into. Without this file Next shows its bare built-in page, and the error is
 * reported nowhere.
 *
 * It replaces the root layout while active, so it must bring its own `<html>`
 * and `<body>`, and it cannot rely on anything the layout provides: no fonts,
 * no providers, no site chrome, and no `globals.css`. Styles are therefore
 * inline, and deliberately plain.
 *
 * **The one page that has to use hex.** The brand tokens are CSS variables
 * defined in `globals.css`, which is exactly what is not loaded here. The
 * values below are copied from it (`--primary-green`, `--cream`, `--ink`), with
 * Tailwind's gray-500 and gray-400 as the other error pages use, and are the
 * reason this file is on the short list of hex exceptions in CLAUDE.md.
 *
 * `retry` rather than `reset`: since Next 16.3, `retry` re-fetches before
 * re-rendering, which is what gives a transient failure a chance to recover.
 */
import { useReportedError } from "@/lib/monitoring/report";

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const reference = useReportedError(error, "global");

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "1rem",
          fontFamily: "system-ui, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif",
          background: "#faf8f5",
          color: "#080f0a",
          textAlign: "center",
        }}
      >
        <main style={{ maxWidth: "28rem" }}>
          <h1 style={{ fontSize: "1.5rem", margin: "0 0 0.75rem" }}>Something went wrong</h1>
          <p style={{ fontSize: "0.875rem", lineHeight: 1.6, color: "#6b7280", margin: "0 0 2rem" }}>
            Kuyash Farms could not load this page. Please try again in a moment.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              border: 0,
              borderRadius: "999px",
              padding: "0.625rem 1.5rem",
              fontSize: "0.875rem",
              fontWeight: 600,
              color: "#fff",
              background: "#2d5f3f",
              cursor: "pointer",
            }}
          >
            Try again
          </button>
          {reference && (
            <p style={{ marginTop: "1.5rem", fontSize: "0.75rem", color: "#9ca3af" }}>
              If this keeps happening, contact us and quote reference{" "}
              <code style={{ userSelect: "all" }}>{reference}</code>
            </p>
          )}
        </main>
      </body>
    </html>
  );
}
