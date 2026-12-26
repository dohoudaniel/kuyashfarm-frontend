"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { m as motion, AnimatePresence } from "framer-motion";
import { Phone, Mail, MapPin, Clock, ArrowRight, CheckCircle2 } from "lucide-react";
import { ease as EASE } from "@kuyash/theme/tokens";
import { Container } from "@kuyash/ui";
import { ApiError } from "@kuyash/api/client";
import { getContactFormToken, sendContactMessage } from "@kuyash/api/contact";
import { getStoreConfig } from "@kuyash/api/cart";
import { fromApiFieldErrors, isValid, validateEmail, validateFields, type FieldErrors } from "@kuyash/site-kit/lib/validation";
import type { StoreConfig } from "@kuyash/api/types";
import { SOCIAL_LINKS } from "@/lib/constants";
import { mailtoHref, telHref } from "@kuyash/site-kit/lib/contact";

const TOPICS = [
  "General Enquiry",
  "Partnership Opportunity",
  "Wholesale / Distribution",
  "Investor Relations",
  "Farm Visits",
  "Kuyash Academy",
  "Other",
];

const SOCIALS: { label: string; key?: keyof typeof SOCIAL_LINKS; d: string }[] = [
  {
    label: "Facebook",
    key: "facebook",
    d: "M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z",
  },
  {
    label: "Instagram",
    key: "instagram",
    d: "M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z",
  },
  {
    label: "YouTube",
    key: "youtube",
    d: "M23.495 6.205a3.007 3.007 0 0 0-2.088-2.088c-1.87-.501-9.396-.501-9.396-.501s-7.507-.01-9.396.501A3.007 3.007 0 0 0 .527 6.205a31.247 31.247 0 0 0-.522 5.805 31.247 31.247 0 0 0 .522 5.783 3.007 3.007 0 0 0 2.088 2.088c1.868.502 9.396.502 9.396.502s7.506 0 9.396-.502a3.007 3.007 0 0 0 2.088-2.088 31.247 31.247 0 0 0 .5-5.783 31.247 31.247 0 0 0-.5-5.805zM9.609 15.601V8.408l6.264 3.602z",
  },
  {
    label: "X",
    d: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z",
  },
];

/** Icons for the accounts that exist; X has no entry in SOCIAL_LINKS yet. */
const socials = SOCIALS.flatMap(({ label, key, d }) => {
  const href = key ? SOCIAL_LINKS[key] : undefined;
  return href ? [{ label, d, href }] : [];
});

function contactRows(config: StoreConfig | null) {
  if (!config) return [];
  return [
    {
      icon: Phone,
      label: "Phone",
      value: config.support_phone,
      href: telHref(config.support_phone) ?? undefined,
    },
    { icon: Mail, label: "Email", value: config.support_email, href: mailtoHref(config.support_email) ?? undefined },
    { icon: MapPin, label: "Address", value: config.address, href: undefined },
    { icon: Clock, label: "Business Hours", value: config.opening_hours, href: undefined },
  ].filter((row) => Boolean(row.value));
}

/** "Report a problem" on an order brings its number (A4 UX-8). Nothing else is taken from the address. */
function orderInAddress(): string | null {
  const order = new URLSearchParams(window.location.search).get("order") ?? "";
  return /^KF-[0-9-]{1,24}$/.test(order) ? order : null;
}

const EMPTY = { name: "", email: "", subject: "", message: "", website: "" };
const neverChanges = () => () => {};

/** The boxes, in the order they are on the page. */
const BOXES = ["name", "email", "subject", "message"] as const;

const CONTACT_RULES = {
  name: (value: string) => (value.trim().length < 2 ? "Enter your name." : undefined),
  email: validateEmail,
  message: (value: string) => {
    if (/^Order KF-[0-9-]+:$/.test(value.trim())) return "Say what you need help with.";
    return value.trim().length < 10 ? "Write a message of at least 10 characters." : undefined;
  },
};

function BoxError({ name, errors }: { name: string; errors: FieldErrors }) {
  if (!errors[name]) return null;
  return (
    <p id={`contact-${name}-error`} role="alert" className="mt-1.5 font-sans text-sm text-error">
      {errors[name]}
    </p>
  );
}

export default function ContactPage() {
  const [config, setConfig] = useState<StoreConfig | null>(null);
  useEffect(() => {
    getStoreConfig().then(setConfig, () => setConfig(null));
  }, []);
  // The page is built ahead of time, where the address is not known yet.
  const order = useSyncExternalStore(neverChanges, orderInAddress, () => null);
  const [typed, setForm] = useState<Partial<typeof EMPTY>>({});
  const form = { ...EMPTY, ...(order && { subject: "Other", message: `Order ${order}: ` }), ...typed };
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  // Fetched on load: the server wants a token at least a few seconds old,
  // which a person filling the form in always has and a script often not.
  const [token, setToken] = useState("");

  const loadToken = useCallback(() => {
    getContactFormToken().then(setToken, () => setToken(""));
  }, []);

  useEffect(() => {
    loadToken();
  }, [loadToken]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    setForm(p => ({ ...p, [e.target.name]: e.target.value }));
    setFieldErrors((shown) => ({ ...shown, [e.target.name]: "" }));
  }

  /** Beside the boxes, with the cursor in the first one (A4 UX-23). */
  function pointOut(problems: FieldErrors) {
    setFieldErrors(problems);
    const first = BOXES.find((name) => problems[name]);
    const box = first && document.getElementById(`contact-${first}`);
    if (!box) return;
    // Focus alone left it under the header, or above a phone's screen.
    box.focus({ preventScroll: true });
    box.scrollIntoView?.({ block: "center" });
  }

  /** What ties a box to its message for a screen reader. */
  const marked = (name: string) => ({
    "aria-invalid": fieldErrors[name] ? true : undefined,
    "aria-describedby": fieldErrors[name] ? `contact-${name}-error` : undefined,
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setFieldErrors({});
    // A browser counts "   " as an answer to a required field. These mirror
    // the server's rules (core/contact.py), so spaces alone are caught here.
    const problems = validateFields(CONTACT_RULES, form);
    if (!isValid(problems)) {
      pointOut(problems);
      return;
    }
    setStatus("sending");
    try {
      await sendContactMessage({
        name: form.name.trim(),
        email: form.email,
        topic: form.subject,
        message: form.message.trim(),
        website: form.website,
        form_token: token,
      });
      setStatus("sent");
    } catch (caught) {
      setStatus("idle");
      if (caught instanceof ApiError) {
        const { topic, ...named } = fromApiFieldErrors(caught.fieldErrors);
        const problems: FieldErrors = topic ? { ...named, subject: topic } : named;
        if (BOXES.some((name) => problems[name])) pointOut(problems);
        // Not about a box: the form's token, say.
        else setError(Object.values(problems)[0] ?? caught.message);
      } else {
        setError("Your message could not be sent. Please try again, or email us.");
      }
      // A fresh token for the retry: the old one may have been the problem.
      loadToken();
    }
  }

  return (
    <>

      <main className="min-h-screen bg-cream">
        <Container>
          <div className="py-24 md:py-32">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-[44%_1fr] lg:gap-16 items-start">

              {/* ── LEFT: copy + contact details ── */}
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: EASE }}
              >
                <p className="mb-4 font-sans text-xs font-bold uppercase tracking-[0.2em] text-brand">
                  Contact Us
                </p>

                <h1 className="mb-5 font-serif font-bold leading-tight text-ink" style={{ fontSize: "clamp(2rem, 5vw, 3.75rem)" }}>
                  We&apos;d Love to<br />Hear From You
                </h1>

                <p className="mb-10 font-sans text-[15px] leading-relaxed text-body max-w-sm">
                  Whether you have a question, want to partner with us, or just want to learn more about Kuyash Farms, we&apos;re here to help.
                </p>

                {/* Contact rows — from /config/, like the footer and the chat
                    widget. This page came from DESIGN with a third copy of
                    the phone, email, address and hours, and the email was not
                    the store's support address. An outage shows no row rather
                    than a stale one. */}
                <div className="space-y-7">
                  {contactRows(config).map(({ icon: Icon, label, value, href }) => (
                    <div key={label} className="flex items-start gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-bg">
                        <Icon className="h-5 w-5 text-brand" />
                      </div>
                      <div>
                        <p className="mb-1 font-sans text-[15px] font-semibold text-ink">{label}</p>
                        {href ? (
                          <a href={href} className="inline-flex min-h-11 items-center font-sans text-small text-body transition-colors hover:text-action">{value}</a>
                        ) : (
                          <p className="font-sans text-sm leading-relaxed text-body">{value}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Follow Us — only accounts that exist. Every icon linked to
                    `#`; fill in SOCIAL_LINKS and the icon appears, as in the
                    footer. */}
                {socials.length > 0 && (
                <div className="mt-10 pt-8 border-t border-border">
                  <p className="mb-4 font-sans text-[15px] font-semibold text-ink">Follow Us</p>
                  <div className="flex items-center gap-3">
                    {socials.map(({ label, d, href }) => (
                      <a
                        key={label}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={label}
                        className="flex h-10 w-10 items-center justify-center rounded-full bg-dark text-white transition-all duration-200 hover:opacity-70"
                      >
                        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
                          <path d={d} />
                        </svg>
                      </a>
                    ))}
                  </div>
                </div>
                )}
              </motion.div>

              {/* ── RIGHT: form card ── */}
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.1, ease: EASE }}
              >
                <div className="rounded-2xl bg-white p-5 sm:p-8 md:p-10 shadow-[0_4px_32px_rgba(0,0,0,0.08)]">
                  <AnimatePresence mode="wait">
                    {status === "sent" ? (
                      <motion.div
                        key="success"
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.4, ease: EASE }}
                        className="flex flex-col items-center py-12 text-center"
                      >
                        <CheckCircle2 className="mb-5 h-14 w-14 text-brand" />
                        <h3 className="mb-2 font-serif text-2xl font-bold text-ink">Message Sent!</h3>
                        <p className="mb-8 max-w-xs font-sans text-sm leading-relaxed text-body">
                          Thank you for reaching out. We&apos;ll get back to you as soon as possible.
                        </p>
                        <button
                          onClick={() => {
                            setForm(EMPTY);
                            setStatus("idle");
                            loadToken();
                          }}
                          className="font-sans text-sm font-semibold text-brand transition-colors hover:opacity-70"
                        >
                          Send another message →
                        </button>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="form"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.3 }}
                      >
                        <p className="mb-1 font-sans text-xs font-bold uppercase tracking-[0.2em] text-brand">
                          Send Us a Message
                        </p>
                        <h2 className="mb-1.5 font-serif text-3xl font-bold text-ink">
                          Get In Touch
                        </h2>
                        <p className="mb-8 font-sans text-sm leading-relaxed text-body">
                          Fill out the form below and we&apos;ll get back to you as soon as possible.
                        </p>

                        {error && (
                          <p role="alert" className="mb-5 rounded-xl border border-tone-danger/20 bg-tone-danger-bg px-4 py-3 font-sans text-sm text-tone-danger">
                            {error}
                          </p>
                        )}
                        <form onSubmit={handleSubmit} className="space-y-5">
                          {/* A honeypot: hidden from people and from screen
                              readers; a bot that fills every field fills this. */}
                          <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                            <label htmlFor="contact-website">Website</label>
                            <input
                              id="contact-website" type="text" name="website" value={form.website}
                              onChange={handleChange} tabIndex={-1} autoComplete="off"
                            />
                          </div>
                          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                            <div>
                              <label htmlFor="contact-name" className="mb-1.5 block font-sans text-sm font-medium text-ink">
                                Full Name <span className="text-error">*</span>
                              </label>
                              <input
                                id="contact-name" type="text" name="name" value={form.name}
                                onChange={handleChange} required {...marked("name")} placeholder="Your name"
                                className="w-full rounded-lg border border-control bg-canvas px-4 py-3 font-sans text-base text-ink placeholder:text-body outline-none transition focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/10"
                              />
                              <BoxError name="name" errors={fieldErrors} />
                            </div>
                            <div>
                              <label htmlFor="contact-email" className="mb-1.5 block font-sans text-sm font-medium text-ink">
                                Email Address <span className="text-error">*</span>
                              </label>
                              <input
                                id="contact-email" type="email" name="email" value={form.email}
                                onChange={handleChange} required {...marked("email")} placeholder="you@example.com"
                                className="w-full rounded-lg border border-control bg-canvas px-4 py-3 font-sans text-base text-ink placeholder:text-body outline-none transition focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/10"
                              />
                              <BoxError name="email" errors={fieldErrors} />
                            </div>
                          </div>

                          <div>
                            <label htmlFor="contact-subject" className="mb-1.5 block font-sans text-sm font-medium text-ink">
                              Subject <span className="text-error">*</span>
                            </label>
                            <div className="relative">
                              <select
                                id="contact-subject" name="subject" value={form.subject}
                                onChange={handleChange} required {...marked("subject")}
                                className="w-full appearance-none rounded-lg border border-control bg-canvas px-4 py-3 font-sans text-base outline-none transition focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/10"
                                style={{ color: form.subject ? "#111827" : "#4a5565" }}
                              >
                                <option value="" disabled>Select a topic</option>
                                {TOPICS.map(t => <option key={t} value={t} style={{ color: "#111827" }}>{t}</option>)}
                              </select>
                              <svg className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-body" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
                              </svg>
                            </div>
                            <BoxError name="subject" errors={fieldErrors} />
                          </div>

                          <div>
                            <label htmlFor="contact-message" className="mb-1.5 block font-sans text-sm font-medium text-ink">
                              Message <span className="text-error">*</span>
                            </label>
                            <textarea
                              id="contact-message" name="message" value={form.message}
                              onChange={handleChange} required {...marked("message")} rows={6}
                              placeholder="How can we help you?"
                              className="w-full rounded-lg border border-control bg-canvas px-4 py-3 font-sans text-base text-ink placeholder:text-body outline-none transition focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/10 resize-none"
                            />
                              <BoxError name="message" errors={fieldErrors} />
                          </div>

                          <button
                            type="submit"
                            disabled={status === "sending"}
                            className="flex w-full items-center justify-center gap-2 rounded-xl py-4 font-sans text-[15px] font-semibold text-white bg-brand hover:bg-brand-hover transition-colors duration-200 disabled:opacity-60"
                          >
                            {status === "sending" ? (
                              <>
                                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                </svg>
                                Sending…
                              </>
                            ) : (
                              <>
                                Send Message
                                <ArrowRight className="h-4 w-4" />
                              </>
                            )}
                          </button>
                        </form>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>

            </div>
          </div>
        </Container>
      </main>

    </>
  );
}
