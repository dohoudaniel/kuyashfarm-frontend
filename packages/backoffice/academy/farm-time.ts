/**
 * Class times as the farm's clock shows them, whatever the computer is set to.
 * Nigeria is an hour ahead of UTC all year.
 */

/** An API instant as a `datetime-local` value: "2027-02-01T10:00". */
export function toFarmInput(iso: string): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Africa/Lagos",
    dateStyle: "short",
    timeStyle: "short",
  })
    .format(new Date(iso))
    .replace(" ", "T");
}

/** A `datetime-local` value typed at the farm, as an instant. Null if it is not a date. */
export function fromFarmInput(value: string): string | null {
  const instant = new Date(`${value.trim()}:00+01:00`);
  return Number.isNaN(instant.getTime()) ? null : instant.toISOString();
}

/** A `datetime-local` value in words, to check it by: "Sunday 1 March 2099, 9:00 am". Empty if it is not a date. */
export function farmInputInWords(value: string): string {
  const instant = fromFarmInput(value);
  if (!instant) return "";
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", ...options }).format(new Date(instant));
  const day = `${part({ weekday: "long" })} ${part({ day: "numeric", month: "long", year: "numeric" })}`;
  return `${day}, ${part({ hour: "numeric", minute: "2-digit", hour12: true })}`;
}
