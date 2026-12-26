import { expect, it } from "vitest";

import { nextClasses } from "@/components/home/next-classes";
import type { AcademyClass } from "@kuyash/api/academy";

/** The home page's next class (HN-7). Moved from the market page's tests, unchanged. */
const cls = (slug: string, date: string, overrides: Partial<AcademyClass> = {}) =>
  ({ slug, scheduled_date: date, is_full: false, is_open_for_registration: true, ...overrides }) as AcademyClass;

it("keeps the next three upcoming classes open for registration, soonest first", () => {
  const classes = [
    cls("past", "2026-12-01T09:00:00Z"),
    cls("closed", "2026-12-20T09:00:00Z", { is_open_for_registration: false }),
    cls("full", "2026-12-12T09:00:00Z", { is_full: true, seats_left: 0 }),
    cls("later", "2027-02-10T09:00:00Z"),
    cls("soonest", "2026-12-10T09:00:00Z"),
    cls("second", "2027-01-15T09:00:00Z"),
    cls("latest", "2027-03-01T09:00:00Z"),
  ];
  expect(nextClasses(classes, new Date("2026-12-08T09:00:00Z")).map((c) => c.slug)).toEqual(["soonest", "second", "later"]);
});
