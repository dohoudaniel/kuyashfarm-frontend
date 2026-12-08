/**
 * Next classes (AB-2), from the API.
 *
 * The prototype mapped over a hardcoded array whose "8 seats left" never
 * moved, however many people booked. Every field here is the class's own:
 * the date, the place staff entered (no town the API did not give, A3 §6),
 * the seats left counted from real bookings, and the price.
 *
 * With none scheduled, an empty state whose next step is the newsletter.
 */

import Image from "next/image";
import { CalendarDays, MapPin, Users } from "lucide-react";

import { Button, EmptyState, Price, SectionHeader } from "@/components/ui";
import { dateText, formatText, isFree, seatsText } from "@/components/academy/format";
import type { AcademyClass } from "@/lib/api/academy";

export function UpcomingClasses({ classes }: { classes: AcademyClass[] }) {
  return (
    <section id="classes" aria-labelledby="classes-heading" className="scroll-mt-24 bg-cream py-section">
      <div className="content-container">
        <SectionHeader
          id="classes-heading"
          eyebrow="Book a seat"
          title="Next classes"
          lead="Classes are held on the farm unless a class says otherwise."
        />

        {classes.length === 0 ? (
          <EmptyState
            className="mt-10"
            icon={CalendarDays}
            title="No classes are scheduled right now."
            description="We are planning the next dates. Leave your email and we will tell you when they are announced."
            action={{ label: "Hear about new classes", href: "#newsletter" }}
          />
        ) : (
          <ul className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            {classes.map((cls) => (
              <li key={cls.id} className="flex flex-col overflow-hidden rounded-card border border-border bg-white">
                {cls.image && (
                  <div className="relative aspect-video bg-tone-neutral-bg">
                    {/* Decorative: the title below names the class. */}
                    <Image src={cls.image} alt="" fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />
                  </div>
                )}
                <div className="flex flex-1 flex-col gap-3 p-6">
                  <h3 className="text-h4 font-semibold text-ink">{cls.title}</h3>
                  {cls.description && <p className="text-small text-body">{cls.description}</p>}
                  <ul className="flex flex-col gap-1.5 text-small text-body">
                    <li className="flex items-center gap-2">
                      <CalendarDays className="h-4 w-4 shrink-0 text-label" aria-hidden />
                      {dateText(cls.scheduled_date)}
                    </li>
                    {(cls.location || cls.format) && (
                      <li className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 shrink-0 text-label" aria-hidden />
                        {cls.location || formatText(cls.format)}
                      </li>
                    )}
                    <li className="flex items-center gap-2">
                      <Users className="h-4 w-4 shrink-0 text-label" aria-hidden />
                      {cls.is_full ? "Sold out" : seatsText(cls.seats_left)}
                    </li>
                  </ul>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                    {isFree(cls.price) ? (
                      <span className="text-lead font-semibold text-ink">Free</span>
                    ) : (
                      <Price amount={cls.price} unit="per person" size="lg" />
                    )}
                    {cls.is_open_for_registration ? (
                      <Button href={`/academy/classes/${cls.slug}`} size="sm" aria-label={`Register for ${cls.title}`}>
                        Register
                      </Button>
                    ) : (
                      <span className="text-small font-semibold text-body">{cls.is_full ? "Sold out" : "Closed"}</span>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
