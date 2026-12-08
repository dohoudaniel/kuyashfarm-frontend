/**
 * Where to send someone after they sign in (F7, technical audit 7 December 2026).
 *
 * `?next=` used to be followed as given, so a link to the real sign-in page
 * could deliver a freshly signed-in customer to another site. Only a path on
 * this site is accepted: it starts with a single "/", and neither it nor its
 * decoded form starts with "//" or "/\" (which browsers treat as another
 * host). Anything else goes to the home page.
 */
export function safeNext(raw: string | null | undefined): string {
  if (!raw) return "/";

  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return "/";
  }

  for (const value of [raw, decoded]) {
    if (!value.startsWith("/")) return "/";
    if (value.startsWith("//") || value.startsWith("/\\")) return "/";
    // Control characters and backslashes have no business in our paths, and
    // some browsers normalise them into a host.
    if (/[\\\u0000-\u001f\u007f]/.test(value)) return "/";
  }
  return raw;
}

/**
 * `path` with `?next=` added when `next` is a path on this site other than
 * home, so links between sign-in and registration keep where the visitor
 * was going (AB-6). Anything `safeNext` refuses is dropped, not passed on.
 */
export function withNext(path: string, next: string | null | undefined): string {
  const safe = safeNext(next);
  return safe === "/" ? path : `${path}?next=${encodeURIComponent(safe)}`;
}
