/**
 * How the company's registration number is shown (footer, terms).
 *
 * The owner types it in back office Settings, with or without its prefix.
 * A bare number is a company's RC number; one entered with a prefix (RC, BN,
 * IT) is shown as entered. Empty means nothing is shown at all: no
 * placeholder, never an invented number.
 */
export function registrationLabel(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return null;
  return /^\d+$/.test(trimmed) ? `RC ${trimmed}` : trimmed;
}
