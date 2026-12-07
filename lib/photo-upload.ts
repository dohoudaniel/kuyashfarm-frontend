/**
 * The browser-side check for back-office photograph uploads (Phase 6, CMS).
 *
 * The same types and size the server accepts for product photographs
 * (`core/uploads.py`). The server checks again from the bytes; this only
 * spares staff a round trip and a vaguer error.
 */

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"] as const;
export const PHOTO_ACCEPT = PHOTO_TYPES.join(",");
export const PHOTO_MAX_BYTES = 10 * 1024 * 1024;

/** Empty when the file is fine, else what to tell the person who chose it. */
export function photoProblem(file: File): string {
  if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) {
    return "Use a JPEG, PNG, WebP or AVIF photograph.";
  }
  if (file.size > PHOTO_MAX_BYTES) return "That photograph is over 10 MB. Use a smaller one.";
  return "";
}

/**
 * JSON fields plus one file, as multipart.
 *
 * - `null` becomes an empty value, which DRF reads as null for a nullable field.
 * - `undefined` is left out.
 * - Keys named in `json` are sent as a JSON string (DRF `JSONField`).
 * - Other arrays are sent as repeated keys (DRF `ListField`).
 */
export function withFile(
  fields: Record<string, unknown>,
  name: string,
  file: File,
  { json = [] }: { json?: string[] } = {},
): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) continue;
    if (json.includes(key)) form.append(key, JSON.stringify(value));
    else if (Array.isArray(value)) for (const item of value) form.append(key, String(item));
    else form.append(key, value === null ? "" : String(value));
  }
  form.append(name, file);
  return form;
}
