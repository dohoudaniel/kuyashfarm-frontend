"use client";

/**
 * Class detail and seat booking.
 *
 * The prototype's version of this page was theatre end to end: a 1500ms
 * `setTimeout`, a reference number built from `Date.now()`, and a push into
 * `localStorage.academy_registrations`. Nobody at the farm ever saw a booking,
 * the seat counter never moved because it was a constant in the source, and
 * clearing your browser silently cancelled your place (audit §3.6).
 *
 * Now the seat is claimed through the API under a row lock, so the last seat in
 * the room can only be sold once, and the booking exists somewhere the farm can
 * actually read it.
 *
 * Layout (AB-4): breadcrumb, the `h1`, date, time, format and place, the price
 * with seats left and "Book a seat", what you will learn, the instructor and
 * questions. The booking form and its behaviour are as they were.
 */

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, CheckCircle2, Clock, MapPin, Monitor, Users } from "lucide-react";

import { Breadcrumb, Button, Field, Input, Price, Select } from "@kuyash/ui";
import { ServiceFaq } from "@kuyash/site-kit/showcase/service/ServiceFaq";
import { dateText, formatText, levelText, timeText } from "@/components/academy/format";
import { ApiError } from "@kuyash/api/client";
import {
  getClass,
  myRegistrations,
  registerForClass,
  type AcademyClassDetail,
  type Registration,
} from "@kuyash/api/academy";
import { rememberRegistration } from "@kuyash/api/guest-registration";
import { useAuth } from "@kuyash/auth/AuthContext";
import { ACADEMY_FAQS } from "@/lib/data/academy";
import { formatPrice, initials } from "@kuyash/ui/utils";
import {
  fromApiFieldErrors,
  isValid,
  validateEmail,
  validateFields,
  validateMeaningfulText,
  validatePersonName,
  validatePhone,
} from "@kuyash/site-kit/lib/validation";

const EXPERIENCE_OPTIONS = [
  { value: "none", label: "No experience" },
  { value: "beginner", label: "Less than 1 year" },
  { value: "some", label: "1–3 years" },
  { value: "experienced", label: "3–5 years" },
  { value: "expert", label: "5+ years" },
];

const H2 = "font-serif text-h3 font-bold text-ink";

/** A booking that still holds a seat; the API refuses a second one (P8-D-1). */
function holdsASeat(registration: Registration, slug: string): boolean {
  return (
    registration.class_slug === slug &&
    (registration.status === "CONFIRMED" ||
      registration.status === "PENDING_PAYMENT" ||
      registration.status === "ATTENDED")
  );
}

function formatWhen(iso: string): { date: string; time: string } {
  return { date: dateText(iso, true), time: timeText(iso) };
}

export function ClassDetailClient({ cls: cached }: { cls: AcademyClassDetail }) {
  // `cls` is fixed for this route, so a plain flag is enough — a different
  // class is a different page and remounts this component.
  const [heroFailed, setHeroFailed] = useState(false);
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();

  // The page is cached for a minute, so for a signed-in visitor the seat count
  // is read again and their own booking looked for: somebody just booked was
  // offered the form again, with the old count, and refused on sending it
  // (P8-D-1). Failures leave the cached page as it was.
  const [fresh, setFresh] = useState<AcademyClassDetail | null>(null);
  const [booking, setBooking] = useState<Registration | null>(null);
  const cls = fresh ?? cached;

  useEffect(() => {
    if (!isAuthenticated) return;
    let live = true;
    getClass(cached.slug).then(
      (latest) => live && setFresh(latest),
      () => {},
    );
    myRegistrations().then(
      (mine) => live && setBooking(mine.find((r) => holdsASeat(r, cached.slug)) ?? null),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [isAuthenticated, cached.slug]);

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    occupation: "",
    farming_experience: "",
  });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { date, time } = formatWhen(cls.scheduled_date);
  const free = Number(cls.price) === 0;

  function change(
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
    if (errors[name]) {
      setErrors((previous) => {
        const next = { ...previous };
        delete next[name];
        return next;
      });
    }
  }

  /**
   * What a booking has to contain to be worth holding a seat for.
   *
   * This form is why this whole module exists: the API accepted
   * `full_name: "..."` with `phone: "aaaaaaaaaa"` and held a real seat on a
   * real class for it. Nobody could have been contacted, and the seat was
   * gone. The server now refuses that too; this is the copy that says so
   * before the seat is taken.
   *
   * `email` is optional only when signed in, where the API falls back to the
   * account address rather than making someone retype it.
   */
  const rules = {
    full_name: validatePersonName,
    email: isAuthenticated
      ? (value: string) => (value.trim() ? validateEmail(value) : undefined)
      : validateEmail,
    phone: validatePhone,
    occupation: (value: string) =>
      value.trim() ? validateMeaningfulText(value, { field: "Occupation" }) : undefined,
  };

  /** Check one field when it is left, in the shape the markup already renders. */
  function blur(field: keyof typeof rules) {
    const message = rules[field](form[field]);
    setErrors((current) => ({ ...current, [field]: message ? [message] : [] }));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError("");

    const problems = validateFields(rules, form);
    if (!isValid(problems)) {
      setErrors(
        Object.fromEntries(Object.entries(problems).map(([field, message]) => [field, [message]])),
      );
      setFormError("Please correct the highlighted fields.");
      document.getElementById(Object.keys(problems)[0]!)?.focus();
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const registration = await registerForClass(cls.slug, {
        full_name: form.full_name.trim(),
        // Signed-in users may leave this blank; the API falls back to the
        // account email rather than making them retype it.
        email: form.email.trim() || undefined,
        phone: form.phone.trim(),
        occupation: form.occupation.trim(),
        farming_experience: form.farming_experience,
      });

      // A guest has no session, and the API will not show a booking to an
      // anonymous caller without the email it was made with.
      if (!isAuthenticated) {
        rememberRegistration(registration.reference, registration.email);
      }

      router.push(`/academy/registrations/${registration.reference}`);
    } catch (caught) {
      if (caught instanceof ApiError) {
        // "Already registered": find the booking, so the page can point to it.
        if (isAuthenticated) {
          void myRegistrations().then(
            (mine) => setBooking(mine.find((r) => holdsASeat(r, cls.slug)) ?? null),
            () => {},
          );
        }
        setFormError(caught.message);
        setErrors(
          Object.fromEntries(
            Object.entries(fromApiFieldErrors(caught.fieldErrors)).map(([field, message]) => [
              field,
              [message],
            ]),
          ),
        );
      } else {
        setFormError("We couldn't complete your registration. Please try again.");
      }
      setSubmitting(false);
    }
  }


  /** The first message for a field, for `Field`'s `error`. */
  const errorFor = (name: string) => errors[name]?.[0];

  const facts = [
    { icon: CalendarDays, label: "Date", value: date },
    { icon: Clock, label: "Starts", value: `${time} · ${cls.duration}` },
    { icon: Monitor, label: "Format", value: formatText(cls.format) },
    // The class's own place, as staff entered it (A3 §6).
    { icon: MapPin, label: "Place", value: cls.location || "Kuyash Farms" },
  ];

  return (
    <main className="min-h-screen bg-cream pb-section pt-28">
      <div className="content-container">
        <Breadcrumb items={[{ label: "Academy", href: "/academy" }, { label: cls.title }]} />

        <div className="mt-4 grid grid-cols-1 gap-10 lg:grid-cols-3">
          <div className="space-y-10 lg:col-span-2">
            <header>
              {cls.level && <p className="eyebrow text-label">{levelText(cls.level)}</p>}
              <h1 className="mt-2 font-serif text-h2 font-bold text-ink md:text-h1">{cls.title}</h1>
              {cls.description && <p className="mt-4 text-lead text-body">{cls.description}</p>}

              {/* Every figure here comes from the database. */}
              <ul aria-label="When and where" className="mt-6 grid grid-cols-1 gap-4 rounded-card border border-border bg-white p-6 sm:grid-cols-2">
                {facts.map(({ icon: Icon, label, value }) => (
                  <li key={label} className="flex items-start gap-3">
                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-label" aria-hidden />
                    <span>
                      <span className="block text-small text-body">{label}</span>
                      <span className="block text-base font-semibold text-ink">{value}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </header>

            {/*
              The photo is a fallback for two cases, not one: a class with no
              photograph, and one that will not load. A class image is
              whatever URL is in the database, and `next/image` refuses any
              host outside `remotePatterns` with a 400. A failed image then
              shows nothing rather than its alt text sprawled over the page.
              Decorative: the heading already names the class.
            */}
            {cls.image && !heroFailed && (
              <div className="relative aspect-video overflow-hidden rounded-card bg-tone-neutral-bg">
                <Image
                  src={cls.image}
                  alt=""
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 66vw"
                  className="object-cover"
                  onError={() => setHeroFailed(true)}
                />
              </div>
            )}

            {(cls.long_description || cls.topics.length > 0 || cls.includes.length > 0) && (
              <section aria-labelledby="learn-heading" className="rounded-card border border-border bg-white p-6">
                <h2 id="learn-heading" className={H2}>
                  What you will learn
                </h2>
                {cls.long_description && <p className="mt-4 text-base text-body">{cls.long_description}</p>}
                {cls.topics.length > 0 && (
                  <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {cls.topics.map((topic) => (
                      <li key={topic} className="flex items-start gap-3 text-base text-ink">
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-label" aria-hidden />
                        {topic}
                      </li>
                    ))}
                  </ul>
                )}
                {cls.includes.length > 0 && (
                  <>
                    <h3 className="mt-6 text-h4 font-semibold text-ink">What the fee covers</h3>
                    <ul className="mt-3 list-disc space-y-1 pl-5 text-base text-body">
                      {cls.includes.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </>
                )}
              </section>
            )}

            {cls.instructor && (
              <section aria-labelledby="instructor-heading" className="rounded-card border border-border bg-white p-6">
                <h2 id="instructor-heading" className={H2}>
                  Your instructor
                </h2>
                <div className="mt-4 flex items-center gap-4">
                  <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-pill bg-tone-neutral-bg font-serif text-lead font-bold text-ink">
                    {cls.instructor.photo ? (
                      <Image
                        src={cls.instructor.photo}
                        alt={`Portrait of ${cls.instructor.name}`}
                        fill
                        sizes="56px"
                        className="object-cover"
                      />
                    ) : (
                      <span aria-hidden>{initials(cls.instructor.name)}</span>
                    )}
                  </div>
                  <div>
                    <p className="text-base font-semibold text-ink">{cls.instructor.name}</p>
                    {cls.instructor.title && <p className="text-small text-body">{cls.instructor.title}</p>}
                  </div>
                </div>
                {cls.instructor.bio && <p className="mt-4 text-base text-body">{cls.instructor.bio}</p>}
              </section>
            )}

            <section aria-labelledby="class-questions-heading">
              <h2 id="class-questions-heading" className={`${H2} mb-6`}>
                Questions
              </h2>
              <ServiceFaq faqs={ACADEMY_FAQS} />
            </section>
          </div>

          {/* Price, seats and booking */}
          <aside className="lg:col-span-1">
            <div className="rounded-card border border-border bg-white p-6 lg:sticky lg:top-24">
              <div className="border-b border-border pb-6">
                {free ? (
                  <p className="text-h3 font-semibold text-ink">Free</p>
                ) : (
                  <Price amount={cls.price} size="lg" />
                )}
                <p className="mt-1 text-small text-body">per person{free ? "" : " · pay online"}</p>
                <p className="mt-4 flex items-center gap-2 text-small text-body">
                  <Users className="h-4 w-4 shrink-0 text-label" aria-hidden />
                  Seats left: <span className="font-semibold text-ink">{`${cls.seats_left} of ${cls.total_seats}`}</span>
                </p>
                {!cls.is_full && cls.seats_left <= 8 && (
                  <p className="mt-2 text-small font-semibold text-tone-warning">
                    Only {cls.seats_left} {cls.seats_left === 1 ? "seat" : "seats"} remaining
                  </p>
                )}
                {cls.is_open_for_registration && !booking && (
                  <Button href="#book" className="mt-4 w-full">
                    Book a seat
                  </Button>
                )}
              </div>

              {booking ? (
                <div className="pt-6">
                  <p className="flex items-center gap-2 text-base font-semibold text-ink">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-tone-success" aria-hidden />
                    You have a seat on this class
                  </p>
                  <p className="mt-2 text-small text-body">
                    {booking.status === "PENDING_PAYMENT"
                      ? "It is held for you until it is paid. "
                      : ""}
                    Reference <span className="font-code">{booking.reference}</span>.
                  </p>
                  <Button href={`/academy/registrations/${booking.reference}`} className="mt-6 w-full">
                    See your booking
                  </Button>
                </div>
              ) : !cls.is_open_for_registration ? (
                <div className="pt-6 text-center">
                  <p className="mb-2 text-base font-semibold text-ink">
                    {cls.is_full ? "This class is full" : "Registration is closed"}
                  </p>
                  <p className="mb-6 text-small text-body">
                    {cls.is_full
                      ? "Every seat has been taken. We run this class regularly, so check back for the next date."
                      : "This date has passed or is no longer accepting bookings."}
                  </p>
                  <Button href="/academy#classes" variant="secondary">
                    See other classes
                  </Button>
                </div>
              ) : (
                <form id="book" onSubmit={onSubmit} noValidate className="scroll-mt-28 space-y-4 pt-6">
                  <h2 className="text-h4 font-semibold text-ink">Register for this class</h2>

                  {formError && (
                    <p role="alert" className="rounded-input border border-error-border bg-tone-danger-bg px-3 py-2 text-small text-tone-danger">
                      {formError}
                    </p>
                  )}

                  <Field id="full_name" label="Full name" error={errorFor("full_name")} required>
                    <Input
                      name="full_name"
                      autoComplete="name"
                      value={form.full_name}
                      onChange={change}
                      onBlur={() => blur("full_name")}
                      placeholder="e.g. Adaeze Okonkwo"
                    />
                  </Field>

                  <Field
                    id="email"
                    label="Email address"
                    error={errorFor("email")}
                    required={!isAuthenticated}
                    hint={isAuthenticated ? `Leave blank to use ${user?.email}.` : undefined}
                  >
                    <Input
                      name="email"
                      type="email"
                      autoComplete="email"
                      value={form.email}
                      onChange={change}
                      onBlur={() => blur("email")}
                      placeholder={user?.email ?? "e.g. adaeze.okonkwo@gmail.com"}
                    />
                  </Field>

                  <Field id="phone" label="Phone number" error={errorFor("phone")} required>
                    <Input
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      value={form.phone}
                      onChange={change}
                      onBlur={() => blur("phone")}
                      placeholder="e.g. 08039876543 or +2348039876543"
                    />
                  </Field>

                  <Field id="occupation" label="Occupation" error={errorFor("occupation")}>
                    <Input
                      name="occupation"
                      value={form.occupation}
                      onChange={change}
                      onBlur={() => blur("occupation")}
                      placeholder="e.g. Poultry farmer, student, shop owner"
                    />
                  </Field>

                  <Field id="farming_experience" label="Farming experience">
                    <Select
                      name="farming_experience"
                      value={form.farming_experience}
                      onChange={change}
                      options={[{ value: "", label: "Select experience" }, ...EXPERIENCE_OPTIONS]}
                    />
                  </Field>

                  <Button type="submit" loading={submitting} className="w-full">
                    {submitting ? "Reserving your seat…" : "Confirm registration"}
                  </Button>

                  <p className="text-center text-small text-body">
                    {free
                      ? "This class is free. Your seat is confirmed straight away."
                      : user?.is_email_verified
                        ? `Pay ${formatPrice(Number(cls.price))} online after booking, or when you arrive at the farm.`
                        : `Pay ${formatPrice(Number(cls.price))} online within an hour of booking, or the seat is released.`}
                  </p>
                  <p className="text-center text-caption text-body">
                    By booking you accept our{" "}
                    <Link href="/terms" target="_blank" className="font-medium text-action underline">
                      Terms &amp; Conditions
                    </Link>
                    . Our{" "}
                    <Link href="/privacy" target="_blank" className="font-medium text-action underline">
                      Privacy Policy
                    </Link>{" "}
                    says how we use these details.
                  </p>
                </form>
              )}
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
