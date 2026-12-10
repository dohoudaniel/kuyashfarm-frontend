"use client";

/**
 * Newsletter sign-up for new class dates (AB-2, the page's last block).
 *
 * Subscribing here does **not** put the address on the list: it sends a
 * confirmation link, and the address joins only when that link is opened. The
 * success copy says so. It once said "You're subscribed!" after an 800ms
 * `setTimeout` against no endpoint at all, which was untrue twice over.
 */
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";

import { Button, Field, Input } from "@kuyash/ui";
import { ApiError } from "@kuyash/api/client";
import { subscribe } from "@kuyash/api/newsletter";
import { validateEmail } from "@kuyash/site-kit/lib/validation";

export function AcademyNewsletter() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const problem = validateEmail(email);
    if (problem) {
      setError(problem);
      return;
    }
    setError("");

    setLoading(true);
    try {
      await subscribe(email.trim(), "academy");
      setSubmitted(true);
    } catch (caught) {
      // Rate limiting is the realistic failure: the endpoint is public and
      // each request can send mail. Neither message reveals whether the
      // address is already on the list.
      setError(
        caught instanceof ApiError
          ? caught.message
          : "We couldn't sign you up just now. Please try again shortly.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="newsletter" aria-labelledby="newsletter-heading" className="scroll-mt-24 bg-dark2 py-section">
      <div className="content-container grid grid-cols-1 items-center gap-10 lg:grid-cols-2">
        <div>
          <p className="eyebrow mb-3 text-on-dark-label">Newsletter</p>
          <h2 id="newsletter-heading" className="font-serif text-h3 font-bold text-white md:text-h2">
            Hear about new classes
          </h2>
          <p className="mt-4 text-lead text-on-dark-body">
            New dates, programmes and scholarship rounds, by email. Unsubscribe at any time.
          </p>
        </div>

        {submitted ? (
          <div role="status" className="flex items-start gap-3 rounded-card border border-control-on-dark p-6">
            <CheckCircle2 className="h-6 w-6 shrink-0 text-on-dark-label" aria-hidden />
            <div>
              <p className="text-base font-semibold text-white">Check your email</p>
              <p className="mt-1 text-small text-on-dark-body">
                We&apos;ve sent a link to confirm your subscription. You&apos;re not on the list until you open it.
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3 sm:flex-row sm:items-start">
            <Field label="Email address" error={error} onDark className="flex-1">
              <Input
                type="email"
                autoComplete="email"
                placeholder="Your email address, e.g. adaeze@gmail.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
                onBlur={() => setError(validateEmail(email) ?? "")}
              />
            </Field>
            <Button type="submit" onDark loading={loading} className="sm:mt-7">
              Subscribe
            </Button>
          </form>
        )}
      </div>
    </section>
  );
}
