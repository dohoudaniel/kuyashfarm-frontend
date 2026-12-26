"use client";

/**
 * The blog's newsletter box (A1 section 8): the sidebar's "Stay informed", and
 * the offer on an empty blog (HN-8).
 *
 * It waited 600ms against no endpoint and said "You're subscribed!". It now
 * does what the academy's box does: the list is double opt-in, so success
 * means a confirmation link was sent, not that the address is on the list.
 */

import { useState } from "react";

import { ApiError } from "@kuyash/api/client";
import { subscribe } from "@kuyash/api/newsletter";
import { validateEmail } from "@kuyash/site-kit/lib/validation";
import { cn } from "@kuyash/ui/utils";

/**
 * `firstArticle`: the wording for a blog with nothing published yet, where
 * "the latest insights" would promise articles that are not there.
 */
export function BlogNewsletter({ className, firstArticle = false }: { className?: string; firstArticle?: boolean }) {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const [subscribeError, setSubscribeError] = useState("");

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = validateEmail(email);
    if (problem) {
      setSubscribeError(problem);
      return;
    }
    setSubscribeError("");
    setSubscribing(true);
    try {
      await subscribe(email.trim(), "blog");
      setSubscribed(true);
    } catch (caught) {
      setSubscribeError(
        caught instanceof ApiError
          ? caught.message
          : "We couldn't sign you up just now. Please try again shortly.",
      );
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <div className={cn("bg-ink rounded-2xl p-6 relative overflow-hidden", className)}>
      <div className="absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage: `linear-gradient(rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.6) 1px, transparent 1px)`,
          backgroundSize: "32px 32px",
        }} />
      <div className="relative z-10">
        <p className="eyebrow text-on-dark-label mb-3">
          Stay informed
        </p>
        <p className="font-serif font-bold text-white text-base leading-snug mb-2">
          {firstArticle ? "Hear when the first article is out." : "Get the latest agricultural insights."}
        </p>
        <p className="text-white/70 text-caption font-sans leading-relaxed mb-5">
          {firstArticle
            ? "Subscribe and we will email you when it is published."
            : "Subscribe to get the latest agricultural insights and practical guides."}
        </p>
        {subscribed ? (
          <div className="bg-primary/30 border border-primary/50 rounded-xl px-4 py-3 text-center">
            <p className="text-white font-semibold text-sm">Check your email</p>
            <p className="text-white/70 text-caption mt-0.5">
              We&apos;ve sent a link to confirm your subscription. You&apos;re not on the list until you open it.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubscribe} noValidate className="space-y-2.5">
            <input
              type="email"
              placeholder="Your email address, e.g. adaeze@gmail.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              aria-label="Email address"
              aria-invalid={subscribeError ? true : undefined}
              className="w-full bg-white/10 border border-control-on-dark text-white placeholder:text-white/60 rounded-xl px-4 py-3 text-base font-sans outline-none focus:border-accent transition-all"
            />
            {subscribeError && (
              <p role="alert" className="text-caption font-sans text-error-on-dark">{subscribeError}</p>
            )}
            <button type="submit" disabled={subscribing}
              className="w-full bg-primary hover:bg-secondary text-white font-semibold text-sm py-3 rounded-xl transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60">
              {subscribing ? "Sending…" : "Subscribe"}
            </button>
            <p className="text-white/70 text-caption font-sans text-center">No spam. Unsubscribe anytime.</p>
          </form>
        )}
      </div>
    </div>
  );
}
