/**
 * Clean what a form sends, in one place (owner request, 17 December).
 *
 * The API client runs every JSON body and upload form through these before
 * sending, so no form has to remember to. They mirror the server's rules
 * (backend `core/text.py`), which are the real defence: a browser the caller
 * controls can skip all of this.
 *
 * - Text is trimmed at both ends. Line breaks inside it are kept; the server
 *   collapses one-line fields itself.
 * - An email address (`email`, or any key ending `_email`) also loses the
 *   invisible characters that come with pasted text, and is lowercased, which
 *   is how accounts are stored and matched.
 * - A password (any key containing `password`) is never changed.
 * - Lists are left alone. A blog post's content is a list of spans, and the
 *   space at the end of "Hello " is the space between two words.
 */

/** Zero-width space, non-joiner, joiner, word joiner, byte-order mark. */
const INVISIBLE_EDGES = /^[\s​-‍⁠﻿]+|[\s​-‍⁠﻿]+$/g;

export function isPasswordKey(key: string): boolean {
  return key.toLowerCase().includes("password");
}

export function isEmailKey(key: string): boolean {
  return key === "email" || key.endsWith("_email");
}

/** An email address, trimmed of whitespace and invisible characters, lowercased. */
export function cleanEmail(value: string): string {
  return value.replace(INVISIBLE_EDGES, "").toLowerCase();
}

/** One value, by the name it is sent under. */
export function cleanValue(key: string, value: string): string {
  if (isPasswordKey(key)) return value;
  if (isEmailKey(key)) return cleanEmail(value);
  return value.trim();
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanObject(body: Record<string, unknown>): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (typeof value === "string") cleaned[key] = cleanValue(key, value);
    else if (isPlainObject(value)) cleaned[key] = cleanObject(value);
    else cleaned[key] = value;
  }
  return cleaned;
}

/** A JSON body. Returns a new object; the one passed in is not changed. */
export function cleanRequestBody<T>(body: T): T {
  return isPlainObject(body) ? (cleanObject(body) as T) : body;
}

/** An upload form. Files pass through; text entries are cleaned like JSON. */
export function cleanFormData(form: FormData): FormData {
  const cleaned = new FormData();
  form.forEach((value, key) => {
    cleaned.append(key, typeof value === "string" ? cleanValue(key, value) : value);
  });
  return cleaned;
}
