/**
 * Links for the farm's contact details (D-07).
 *
 * Every page that shows a phone number or an email address builds its link
 * here, so a number typed into the back office as "+234 803 987 6543" dials
 * the same way in the footer, on the contact page, in the chat widget and on
 * every service and project page. The values themselves come only from the
 * store settings (`/config/`); nothing in the public pages types its own.
 *
 * An empty setting gives `null`, and the caller renders nothing for that line:
 * a missing line is better than a stale one.
 */

/** `tel:` link for a phone number as people write it, or null if empty. */
export function telHref(phone: string | null | undefined): string | null {
  const digits = (phone ?? "").replace(/[^+\d]/g, "");
  return digits ? `tel:${digits}` : null;
}

/** `mailto:` link for an email address, or null if empty. */
export function mailtoHref(email: string | null | undefined): string | null {
  const address = (email ?? "").trim();
  return address ? `mailto:${address}` : null;
}

/**
 * Where an "Enquire" button goes: the configured email address, or the
 * contact form when there is none. The form posts to the API, so it always
 * reaches someone.
 */
export function enquiryHref(email: string | null | undefined): string {
  return mailtoHref(email) ?? "/contact";
}
