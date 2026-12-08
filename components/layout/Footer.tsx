"use client";

import Link from "next/link";

/**
 * Site footer: navigation, contact details and social links.
 *
 * The wholesale and distributor links live here rather than in the main nav,
 * because they are for a minority of visitors who go looking.
 */
import { MapPin, Phone, Mail, Clock, Instagram, Facebook, Youtube, MessageCircle } from "lucide-react";
import { SITE_CONFIG, SOCIAL_LINKS } from "@/lib/constants";
import type { StoreConfig } from "@/lib/api/types";
import type { ShowcaseSummary } from "@/lib/api/showcase";
import { footerServiceLinks } from "@/lib/showcase";
import { registrationLabel } from "@/lib/registration";
import { mailtoHref, telHref } from "@/lib/contact";
import { BrandLeaf } from "@/components/ui";

/**
 * Contact details, from the back office rather than from this file.
 *
 * All four of these were literals here — an address, a phone number, an email
 * and opening hours the business could not change without a developer and a
 * deploy. The phone number was also a *different* number from `support_phone`
 * in the store settings, so the site advertised one and the back office
 * believed another, with nothing to reconcile them. That is the failure the
 * `/config/` endpoint already exists to prevent: the free-shipping threshold
 * once read N80,000 at checkout and N200,000 in the chatbot for exactly this
 * reason.
 *
 * `config` arrives as a prop from the root layout, which is a Server
 * Component, so this costs no client request and no round trip on first paint.
 * It is nullable because an API outage must not take the footer down — a
 * missing line is better than a broken page, and better than a stale
 * hardcoded one that contradicts the shop.
 */
function contactLines(config: StoreConfig | null) {
  if (!config) return [];

  return [
    { icon: MapPin, text: config.address, href: null },
    // Tappable through the shared helper, like every phone and email (D-07).
    { icon: Phone, text: config.support_phone, href: telHref(config.support_phone) },
    { icon: Mail, text: config.support_email, href: mailtoHref(config.support_email) },
    { icon: Clock, text: config.opening_hours, href: null },
    // An empty setting renders nothing rather than an icon beside a blank.
  ].filter((line) => Boolean(line.text));
}

export function Footer({
  config = null,
  showcase = [],
}: {
  config?: StoreConfig | null;
  /** Published service and project records (CMS-7); empty means the built-in list. */
  showcase?: ShowcaseSummary[];
}) {
  const currentYear = new Date().getFullYear();
  const registration = registrationLabel(config?.registration_number);

  return (
    <footer className="bg-ink text-white">
      {/* Main Footer */}
      <div className="mx-auto max-w-7xl 2xl:max-w-[1536px] px-6 pt-16 pb-10 lg:px-8 lg:pt-20">
        <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8 xl:gap-12">

          {/* Col 1 — Brand */}
          <div className="lg:col-span-1">
            {/* Named by its own words plus a hidden "home"; an aria-label
                that left out the visible text failed WCAG 2.5.3. */}
            <Link href="/" className="mb-4 inline-flex items-center gap-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary">
                <BrandLeaf className="w-3.5 h-3.5 text-white" />
              </div>
              <div className="flex flex-col leading-none">
                <span className="font-serif text-base font-bold tracking-tight text-white">Kuyash</span>{" "}
                <span className="font-sans text-caption font-semibold uppercase tracking-[0.2em] text-white/60 mt-0.5">Integrated Farm</span>
              </div>
              <span className="sr-only"> home</span>
            </Link>
            {/* DESIGN's tagline, kept by the owner (8 December). */}
            <p className="mb-6 font-sans text-sm leading-relaxed text-white/70">
              Nigeria&apos;s premier integrated farm — cultivating food, community and the future of agriculture.
            </p>
            {/* Social Icons */}
            <div className="flex items-center gap-3">
              {/* Only accounts that exist. Every one of these was `href="#"`
                  — four icons promising a presence the business does not have,
                  and a visitor who clicks one learns something about how
                  carefully the rest of the site was built. Fill in
                  SOCIAL_LINKS and the icon appears. */}
              {(
                [
                  { icon: Instagram, label: "Instagram", href: SOCIAL_LINKS.instagram },
                  { icon: Facebook, label: "Facebook", href: SOCIAL_LINKS.facebook },
                  { icon: Youtube, label: "YouTube", href: SOCIAL_LINKS.youtube },
                  { icon: MessageCircle, label: "WhatsApp", href: SOCIAL_LINKS.whatsapp },
                ] as const
              )
                .filter((link): link is typeof link & { href: string } => Boolean(link.href))
                .map(({ icon: Icon, label, href }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 text-white/60 transition-all duration-200 hover:border-accent hover:text-accent"
                >
                  <Icon className="h-3.5 w-3.5" />
                </a>
              ))}
            </div>
          </div>

          {/* Col 2 — Quick Links */}
          <div>
            <h4 className="mb-5 eyebrow text-on-dark-label">
              Quick Links
            </h4>
            <ul className="space-y-3">
              {[
                // DESIGN's six, then the shop's own (owner, 8 December).
                // "Our Services" is `/#services`: a bare `#services` only
                // worked on the home page. "Blog & News" is back now that
                // `/blog` exists; it was `#blog`, a deleted section.
                { label: "Home", href: "/" },
                { label: "About Us", href: "/about" },
                { label: "Our Services", href: "/#services" },
                { label: "Shop", href: "/categories" },
                { label: "Kuyash Academy", href: "/academy" },
                { label: "Blog & News", href: "/blog" },
                { label: "Contact Us", href: "/contact" },
                { label: "Wholesale Pricing", href: "/become-wholesaler" },
                { label: "Become a Distributor", href: "/become-distributor" },
                { label: "My orders", href: "/orders" },
              ].map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="group inline-flex min-h-11 items-center gap-1.5 py-1.5 font-sans text-sm text-white/70 transition-colors duration-200 hover:text-white"
                  >
                    <span className="h-px w-0 bg-accent transition-all duration-200 group-hover:w-3" />
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 3 — Services */}
          <div>
            <h4 className="mb-5 eyebrow text-on-dark-label">
              Our Services
            </h4>
            <ul className="space-y-3">
              {footerServiceLinks(showcase).map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="group inline-flex min-h-11 items-center gap-1.5 py-1.5 font-sans text-sm text-white/70 transition-colors duration-200 hover:text-white"
                  >
                    <span className="h-px w-0 bg-accent transition-all duration-200 group-hover:w-3" />
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 4 — Contact */}
          <div>
            <h4 className="mb-5 eyebrow text-on-dark-label">
              Contact
            </h4>
            <ul className="space-y-4">
                {contactLines(config).map(({ icon: Icon, text, href }) => (
                <li key={text} className="flex items-start gap-3">
                  <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                  {href ? (
                    <a href={href} className="font-sans text-sm leading-snug text-white/70 transition-colors hover:text-accent">
                      {text}
                    </a>
                  ) : (
                    <span className="font-sans text-sm leading-snug text-white/70">{text}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Divider */}
      <div className="mx-auto max-w-7xl 2xl:max-w-[1536px] px-6 lg:px-8">
        <div className="h-px bg-white/8" />
      </div>

      {/* Bottom Bar */}
      <div className="mx-auto max-w-7xl 2xl:max-w-[1536px] px-6 py-6 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex flex-col items-center gap-1 sm:items-start">
            <p className="font-sans text-xs text-white/60">
              © {currentYear} {SITE_CONFIG.name}.
              {registration && <> {registration}.</>} All rights reserved.
            </p>
            <p className="font-sans text-xs text-white/60">Designed &amp; built with care in Nigeria.</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
            {/* These were `href="#"`. A shop that takes card payments and
                collects addresses cannot have a Privacy Policy link that goes
                nowhere — under the NDPR that is not a cosmetic gap. The pages
                exist now and describe what this system actually does. */}
            {[
              { label: "Privacy Policy", href: "/privacy" },
              { label: "Terms & Conditions", href: "/terms" },
              { label: "Cookie Policy", href: "/cookies" },
            ].map(({ label, href }) => (
              <Link
                key={label}
                href={href}
                className="inline-flex min-h-11 items-center font-sans text-xs text-white/60 transition-colors duration-200 hover:text-accent"
              >
                {label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
