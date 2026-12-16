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
import { ArrowRight, CheckCircle2 } from "lucide-react";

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
    <section id="newsletter" aria-labelledby="newsletter-heading" className="scroll-mt-24 bg-ink py-section">
      <div className="content-container">
        {/* DESIGN's card (owner, 16 December 2026), in the design system's colours. */}
        <div className="relative overflow-hidden rounded-card border border-white/8 bg-linear-135 from-ink via-primary-dark to-ink p-8 md:p-16">
          {/* A faint grid and a glow, as in DESIGN; decoration only. */}
          <div
            aria-hidden
            className="absolute inset-0 bg-[linear-gradient(var(--color-control-on-dark)_1px,transparent_1px),linear-gradient(90deg,var(--color-control-on-dark)_1px,transparent_1px)] bg-size-[48px_48px] opacity-[0.06]"
          />
          <div aria-hidden className="absolute top-0 left-1/2 h-50 w-100 -translate-x-1/2 rounded-full bg-primary/30 blur-[80px]" />

          <div className="relative flex flex-col items-start justify-between gap-12 lg:flex-row lg:items-center">
            <div className="max-w-lg">
              <p className="eyebrow mb-4 text-on-dark-label">Stay connected</p>
              <h2 id="newsletter-heading" className="mb-4 font-serif text-h3 font-bold text-white md:text-h2">
                Get agricultural insights{" "}
                <span className="block text-wheat">delivered to your inbox.</span>
              </h2>
              <p className="text-base text-on-dark-body">
                Upcoming programmes, scholarship alerts and farming insights, by email.
              </p>
            </div>

            <div className="w-full lg:w-auto lg:min-w-100">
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
                <>
                  <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3 sm:flex-row sm:items-start">
                    {/* The label is for screen readers; DESIGN shows the placeholder only. */}
                    <Field label={<span className="sr-only">Email address</span>} error={error} onDark className="flex-1">
                      <Input
                        type="email"
                        autoComplete="email"
                        placeholder="Enter your email address"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setError("");
                        }}
                        onBlur={() => setError(validateEmail(email) ?? "")}
                      />
                    </Field>
                    {/* sm:mt-2 matches the hidden label's margin, so the button lines up with the input. */}
                    <Button type="submit" onDark loading={loading} className="sm:mt-2">
                      Subscribe
                      <ArrowRight className="h-4 w-4" aria-hidden />
                    </Button>
                  </form>
                  <p className="mt-3 text-caption text-on-dark-body">No spam. Unsubscribe anytime.</p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
