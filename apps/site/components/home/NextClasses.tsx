/**
 * Next classes at the academy (HN-7).
 *
 * The next three classes that are still ahead, open for registration and not
 * full, soonest first, from `/academy/classes/`. Every field is the API's:
 * the seats left are counted from real bookings. With none, one line and a
 * link to the academy.
 */

import Link from "next/link";
import { CalendarDays, MapPin, Users } from "lucide-react";

import { Button, SectionHeader } from "@kuyash/ui";
import type { AcademyClass } from "@kuyash/api/academy";
import { formatPrice } from "@kuyash/ui/utils";

export const CLASS_COUNT = 3;

/** The next classes a visitor can book, soonest first. */
export function nextClasses(classes: AcademyClass[], now: Date = new Date()): AcademyClass[] {
  return classes
    .filter((c) => c.is_open_for_registration && !c.is_full)
    .filter((c) => new Date(c.scheduled_date).getTime() > now.getTime())
    .sort((a, b) => new Date(a.scheduled_date).getTime() - new Date(b.scheduled_date).getTime())
    .slice(0, CLASS_COUNT);
}

const FORMATS: Record<string, string> = {
  IN_PERSON: "In person",
  ONLINE: "Online",
  HYBRID: "Hybrid",
};

function formatLabel(format: string): string {
  if (FORMATS[format]) return FORMATS[format];
  const words = format.replace(/_/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** In Lagos time, so the server and the browser print the same day. */
function when(iso: string): string {
  return new Date(iso).toLocaleDateString("en-NG", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lagos",
  });
}

function seats(left: number): string {
  return `${left} ${left === 1 ? "seat" : "seats"} left`;
}

export function NextClasses({ classes }: { classes: AcademyClass[] }) {
  return (
    <section aria-labelledby="classes-heading" className="bg-white py-section">
      <div className="content-container">
        <SectionHeader
          id="classes-heading"
          title="Next classes at the academy"
          action={
            classes.length > 0 ? (
              <Button href="/academy" variant="secondary">
                See all classes
              </Button>
            ) : undefined
          }
        />

        {classes.length === 0 ? (
          <p className="mt-6 text-base text-body">
            <span>No classes are open for booking right now.</span>{" "}
            <Link href="/academy" className="font-semibold text-label underline underline-offset-4">
              Visit the academy
            </Link>
          </p>
        ) : (
          <ul className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {classes.map((c) => (
              <li
                key={c.id}
                className="relative flex flex-col gap-3 rounded-card border border-border bg-white p-6 transition-shadow duration-200 hover:shadow-card-hover"
              >
                <h3 className="text-h4 font-semibold text-ink">
                  <Link href={`/academy/classes/${c.slug}`} className="after:absolute after:inset-0">
                    {c.title}
                  </Link>
                </h3>
                <p className="flex items-center gap-2 text-small text-body">
                  <CalendarDays className="h-4 w-4 shrink-0 text-label" aria-hidden />
                  {when(c.scheduled_date)}
                </p>
                <p className="flex items-center gap-2 text-small text-body">
                  <MapPin className="h-4 w-4 shrink-0 text-label" aria-hidden />
                  {formatLabel(c.format)}
                </p>
                <div className="mt-auto flex items-end justify-between gap-3 pt-2">
                  <p className="text-lead font-semibold text-ink">
                    {Number(c.price) === 0 ? "Free" : formatPrice(c.price)}
                  </p>
                  <p className="flex items-center gap-1.5 text-small text-body">
                    <Users className="h-4 w-4 shrink-0 text-label" aria-hidden />
                    {seats(c.seats_left)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
