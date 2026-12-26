/** The classes a visitor can book next, for the home page's academy band (HN-7). */

import type { AcademyClass } from "@kuyash/api/academy";

export const CLASS_COUNT = 3;

/** The next classes a visitor can book, soonest first. */
export function nextClasses(classes: AcademyClass[], now: Date = new Date()): AcademyClass[] {
  return classes
    .filter((c) => c.is_open_for_registration && !c.is_full)
    .filter((c) => new Date(c.scheduled_date).getTime() > now.getTime())
    .sort((a, b) => new Date(a.scheduled_date).getTime() - new Date(b.scheduled_date).getTime())
    .slice(0, CLASS_COUNT);
}
