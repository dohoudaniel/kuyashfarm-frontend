/**
 * A phone number or email address from the store settings, as a link (D-07).
 *
 * Renders nothing for an empty value, so a page can place these
 * unconditionally and an unset setting simply leaves no line.
 */

import { mailtoHref, telHref } from "../lib/contact";

type Props = { value: string | null | undefined; className?: string };

export function PhoneLink({ value, className }: Props) {
  const href = telHref(value);
  if (!href) return null;
  return (
    <a href={href} className={className}>
      {value!.trim()}
    </a>
  );
}

export function EmailLink({ value, className }: Props) {
  const href = mailtoHref(value);
  if (!href) return null;
  return (
    <a href={href} className={className}>
      {value!.trim()}
    </a>
  );
}
