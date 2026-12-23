/**
 * Academy: programmes, classes and seat bookings.
 *
 * This replaces the prototype's entire academy plane, which wrote registrations
 * to the visitor's own `localStorage` (audit §3.6). Nobody at the farm ever saw
 * them, seat counts were hardcoded constants that never moved, and clearing
 * your browser cancelled your booking without telling anyone.
 *
 * Seat availability is now computed from real bookings and enforced under a row
 * lock server-side, so the last seat can only be sold once.
 */

import type { PaymentOutcome } from "./orders";
import { ApiError, apiClient, fetchPublic } from "./client";
import { TAGS } from "./cache-tags";

export type RegistrationStatus =
  | "PENDING_PAYMENT"
  | "CONFIRMED"
  | "ATTENDED"
  | "CANCELLED"
  | "NO_SHOW";

export interface Program {
  id: string;
  title: string;
  slug: string;
  description: string;
  duration: string;
  level: string;
  price: string;
  /**
   * Presentation, and deliberately server-owned.
   *
   * These four used to be a hardcoded array in `lib/data/academy.ts` that the
   * public page read *instead of* this endpoint, so a programme created in the
   * back office never appeared on the site. Keeping the look-and-feel on the
   * client was the tempting half-measure and is worse: a new programme the
   * client did not recognise would render with a default icon, no outcomes and
   * no certification line — which reads as a broken page, not a new one.
   */
  certification: string;
  outcomes: string[];
  category: string;
  /** A lucide-react icon name. Unknown values fall back to a leaf. */
  icon: string;
}

export interface AcademyClass {
  id: string;
  title: string;
  slug: string;
  description: string;
  instructor_name: string;
  program_title: string;
  scheduled_date: string;
  duration: string;
  location: string;
  format: string;
  level: string;
  price: string;
  total_seats: number;
  image: string;
  /** Derived from real bookings — never a constant. */
  seats_left: number;
  is_full: boolean;
  is_open_for_registration: boolean;
}

export interface Instructor {
  id: string;
  name: string;
  title: string;
  bio: string;
  photo: string | null;
  specialties: string[];
}

export interface AcademyClassDetail extends AcademyClass {
  long_description: string;
  instructor: Instructor | null;
  /** Syllabus points and what the fee covers. Editable in the admin. */
  topics: string[];
  includes: string[];
}

export interface Registration {
  id: string;
  reference: string;
  class_title: string;
  class_slug: string;
  scheduled_date: string;
  price: string;
  full_name: string;
  email: string;
  phone: string;
  occupation: string;
  farming_experience: string;
  status: RegistrationStatus;
  registered_at: string;
  /** When an unpaid hold is released; null when there is none. */
  hold_expires_at?: string | null;
  /** The class's facts, for My classes (part F). */
  class_location?: string;
  class_duration?: string;
  class_format?: string;
  class_level?: string;
  class_instructor?: string;
  /** Empty when the class belongs to no programme. */
  class_program?: string;
  class_image?: string;
  /** Paid and not being given back; "0.00" when nothing is. */
  amount_paid?: string;
  /** The owner may cancel a paid booking for a full refund until then. */
  refund_until?: string;
  /** Where a cancelled booking's money is; blank when none is owed back. */
  refund_status?: "" | "IN_PROGRESS" | "BY_HAND" | "REFUNDED";
}

export interface RegistrationInput {
  full_name: string;
  /** Optional only when signed in; the API falls back to the account email. */
  email?: string;
  phone: string;
  occupation?: string;
  farming_experience?: string;
}

// ── Public reads (safe from Server Components) ───────────────────────────────
/** Unpaginated by design: `pagination_class = None` server-side. */
export function fetchProgramsPublic(): Promise<Program[]> {
  return fetchPublic<Program[]>("/academy/programs/", {
    tags: [TAGS.academy],
    offlineFallback: [],
  });
}

export function fetchClassesPublic(params?: {
  program?: string;
  level?: string;
  format?: string;
}): Promise<AcademyClass[]> {
  const query = new URLSearchParams(
    Object.entries(params ?? {}).filter(([, value]) => Boolean(value)) as [string, string][],
  ).toString();
  return fetchPublic<AcademyClass[]>(`/academy/classes/${query ? `?${query}` : ""}`, {
    tags: [TAGS.academy],
    offlineFallback: [],
  });
}

export function fetchClassPublic(slug: string): Promise<AcademyClassDetail> {
  return fetchPublic<AcademyClassDetail>(`/academy/classes/${slug}/`, {
    tags: [TAGS.academy],
  });
}

/**
 * A class for its public page, or null when the API says there is no such
 * class (404). Any other failure is thrown (P8-A-1), so a rate limit or an
 * outage is an error page Next does not cache, never a "not found".
 */
export async function fetchClassPublicOrNull(slug: string): Promise<AcademyClassDetail | null> {
  try {
    return await fetchClassPublic(slug);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

// ── Client-side ──────────────────────────────────────────────────────────────
export function listClasses(): Promise<AcademyClass[]> {
  return apiClient.get<AcademyClass[]>("/academy/classes/");
}

export function getClass(slug: string): Promise<AcademyClassDetail> {
  return apiClient.get<AcademyClassDetail>(`/academy/classes/${slug}/`);
}

/** Book a seat. Guests may register; they just have to give an email. */
export function registerForClass(
  slug: string,
  input: RegistrationInput,
): Promise<Registration> {
  return apiClient.post<Registration>(`/academy/classes/${slug}/register/`, { ...input });
}

export function myRegistrations(): Promise<Registration[]> {
  return apiClient.get<Registration[]>("/academy/registrations/mine/");
}

/**
 * Look up one booking by its reference.
 *
 * References are guessable enough that the API will not hand a booking to an
 * anonymous caller unless they also supply the email it was made with.
 */
export function getRegistration(reference: string, email?: string): Promise<Registration> {
  const query = email ? `?email=${encodeURIComponent(email)}` : "";
  return apiClient.get<Registration>(`/academy/registrations/${reference}/${query}`);
}

export function cancelRegistration(reference: string): Promise<Registration> {
  return apiClient.post<Registration>(`/academy/registrations/${reference}/cancel/`);
}

/**
 * Pay for a held seat online (PRD §13 Q6).
 *
 * The booking already exists and already holds the seat — this only settles
 * it. Guests must pass the email the booking was made with: references appear
 * in a forwardable email, so one alone identifies a booking without proving it
 * is yours.
 *
 * The booking is confirmed by Paystack's signed webhook, not by the customer
 * coming back through a URL. Poll `verifyClassPayment` on the return page: the
 * redirect usually beats the webhook, and telling somebody their payment
 * failed when it succeeded is the worst outcome available.
 *
 * Null when an earlier payment turns out to have gone through.
 */
export function payForRegistration(
  reference: string,
  email?: string,
): Promise<{ authorization_url: string; reference: string; amount: string } | null> {
  const suffix = email ? `?email=${encodeURIComponent(email)}` : "";
  return apiClient.post(`/academy/registrations/${reference}/pay/${suffix}`);
}

/** What became of one payment, and the booking as it now stands. Guests pass their email. */
export function verifyClassPayment(
  paymentReference: string,
  email?: string,
): Promise<{ outcome: PaymentOutcome; registration: Registration }> {
  const suffix = email ? `?email=${encodeURIComponent(email)}` : "";
  return apiClient.get(`/academy/payments/${paymentReference}/verify/${suffix}`);
}

export interface Instructor {
  id: string;
  name: string;
  title: string;
  bio: string;
  photo: string | null;
  specialties: string[];
}

/**
 * The teaching staff, for the academy page.
 *
 * Unpaginated — a bare array, not `{results, count}`. It is a handful of
 * people rendered as a row of cards; typing it as paginated would crash on
 * `.map`, which is the specific mistake seven other endpoints in this API
 * invite.
 *
 * The page used to render a hardcoded array, so an instructor added in the
 * back office appeared nowhere and the two slowly diverged.
 */
export function fetchInstructorsPublic(): Promise<Instructor[]> {
  // `offlineFallback` so an unreachable API at build time renders the section
  // empty rather than failing the whole page — the same treatment the other
  // academy reads get.
  return fetchPublic<Instructor[]>("/academy/instructors/", {
    tags: [TAGS.academy],
    offlineFallback: [],
  });
}

/** A graduate's testimonial, as published by staff with the person's consent. */
export interface Testimonial {
  id: string;
  quote: string;
  name: string;
  role: string;
  location: string;
  /** What changed for them, in their words, e.g. "Lower feed costs". */
  result: string;
  program_title: string | null;
  photo: string | null;
}

/**
 * Published graduate testimonials (BE #91). Unpaginated, like the
 * instructors. Empty until staff publish one, and the page then shows no
 * section: there is no seed and no fallback text.
 */
export function fetchTestimonialsPublic(): Promise<Testimonial[]> {
  return fetchPublic<Testimonial[]>("/academy/testimonials/", {
    tags: [TAGS.academy],
    offlineFallback: [],
  });
}
