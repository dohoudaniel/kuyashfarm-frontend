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
