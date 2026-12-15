/**
 * A blog post's publication date as readers see it: "9 December 2026".
 *
 * Fixed locale and timezone, not the visitor's. `toLocaleDateString()` with
 * neither renders on the server in the server's zone and in the browser in the
 * reader's, so the two disagree and React abandons the tree.
 *
 * Only an ISO timestamp (the API's `published_at`) is formatted. The offline
 * fallback articles already carry a written date ("Aug 8, 2026"), and parsing
 * that would read it as local midnight, which can land on the day before in
 * Lagos; anything that is not ISO is shown as written.
 */
export function formatPostDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-NG", {
    timeZone: "Africa/Lagos",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
