/**
 * Whether the API could have made this slug (Django's slug rule).
 *
 * Anybody can type an address, and each new one costs an API call. One that
 * cannot exist is "not found" without asking.
 */
export function isSlug(value: string): boolean {
  return /^[A-Za-z0-9_-]{1,255}$/.test(value);
}
