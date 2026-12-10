"use client";

import { useId } from "react";
import Link from "next/link";

/**
 * Site footer (HN-4): it mirrors the header's groups (Shop, Our work, For
 * businesses, About), then the contact details from the store settings and
 * the social links that exist. The groups come from the same `NAV_LINKS` and
 * showcase lists as the header, so the two cannot drift apart.
 */
import { MapPin, Phone, Mail, Clock, Navigation, Instagram, Facebook, Youtube, MessageCircle } from "lucide-react";
import { SITE_CONFIG, SOCIAL_LINKS, type NavLink } from "@/lib/constants";
import type { StoreConfig } from "@kuyash/api/types";
import type { ShowcaseSummary } from "@kuyash/api/showcase";
import { footerServiceLinks, navLinks } from "@kuyash/site-kit/lib/showcase";
import { registrationLabel } from "@/lib/registration";
import { mailtoHref, mapHref, telHref, whatsappHref } from "@kuyash/site-kit/lib/contact";
import { useCartDrawer } from "@/lib/store/useCartDrawer";
import { BrandLeaf } from "@kuyash/ui";
import { buildNav, type NavSection } from "@/components/layout/navbar/model";
import { FooterWordmark } from "@/components/layout/FooterWordmark";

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
    { key: "address", icon: MapPin, text: config.address, href: null },
    { key: "hours", icon: Clock, text: config.opening_hours, href: null },
    // Tappable through the shared helpers, like every phone and email (D-07).
    { key: "phone", icon: Phone, text: config.support_phone, href: telHref(config.support_phone) },
    // HN-2: wa.me with the international number in digits.
    {
      key: "whatsapp",
      icon: MessageCircle,
      text: config.whatsapp_number,
      href: whatsappHref(config.whatsapp_number),
      prefix: "WhatsApp ",
    },
    { key: "email", icon: Mail, text: config.support_email, href: mailtoHref(config.support_email) },
    // https only (`mapHref`); the line goes when the link is not usable.
    {
      key: "map",
      icon: Navigation,
      text: mapHref(config.map_url) ? "Get directions" : "",
      href: mapHref(config.map_url),
      external: true,
    },
    // An empty setting renders nothing rather than an icon beside a blank.
  ].filter((line) => Boolean(line.text?.trim()));
}

const LINK_CLASSES =
  "group inline-flex min-h-11 min-w-11 items-center gap-1.5 py-1.5 font-sans text-small text-white/70 transition-colors duration-200 hover:text-white";

function FooterLink({ link }: { link: NavLink }) {
  return (
    <Link href={link.href} prefetch={false} className={LINK_CLASSES}>
      <span aria-hidden className="h-px w-0 bg-accent transition-all duration-200 group-hover:w-3" />
      {link.label}
    </Link>
  );
}

/** A headed list inside a column, e.g. the projects under "Coming soon". */
function FooterSubList({ heading, links }: { heading: string; links: NavLink[] }) {
  const id = useId();
  return (
    <>
      <p id={id} className="font-sans text-caption font-semibold text-white/60">
        {heading}
      </p>
      <ul aria-labelledby={id} className="pl-3">
        {links.map((link) => (
          <li key={link.href}>
            <FooterLink link={link} />
          </li>
        ))}
      </ul>
    </>
  );
}

/** A column: a heading and its links; a section with a heading nests as its own list. */
function FooterColumn({ title, sections, children }: { title: string; sections: NavSection[]; children?: React.ReactNode }) {
  return (
    <div>
      <h2 className="mb-5 eyebrow text-on-dark-label">{title}</h2>
      <ul className="space-y-1">
        {children}
        {sections.flatMap((section) =>
          section.heading
            ? [
                <li key={section.heading} className="pt-2">
                  <FooterSubList heading={section.heading} links={section.links} />
                </li>,
              ]
            : section.links.map((link) => (
                <li key={link.href}>
                  <FooterLink link={link} />
                </li>
              )),
        )}
      </ul>
    </div>
  );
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
  const openCart = useCartDrawer((state) => state.open);
  // The header's groups; "Our work" lists every published division, even
  // one left out of the header's menu.
  const menus = new Map(
    buildNav(footerServiceLinks(showcase), navLinks(showcase).projects).flatMap((entry) =>
      entry.kind === "menu" ? [[entry.label, entry.sections] as const] : [],
    ),
  );

  return (
    <footer className="bg-ink text-white">
      {/* Main Footer */}
      <div className="mx-auto max-w-7xl 2xl:max-w-[1536px] px-6 pt-16 pb-10 lg:px-8 lg:pt-20">
        <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8 xl:grid-cols-[1.4fr_1fr_1fr_1fr_1fr_1.4fr] xl:gap-10">

          {/* Col 1 — Brand */}
          <div>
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

          <FooterColumn title="Shop" sections={[]}>
            <li>
              <FooterLink link={{ label: "Market", href: "/market" }} />
            </li>
            <li>
              <FooterLink link={{ label: "All categories", href: "/categories" }} />
            </li>
            <li>
              {/* The cart is a drawer, not a page: this opens it. */}
              <button type="button" onClick={openCart} className={LINK_CLASSES}>
                <span aria-hidden className="h-px w-0 bg-accent transition-all duration-200 group-hover:w-3" />
                Cart
              </button>
            </li>
            <li>
              <FooterLink link={{ label: "Order history", href: "/orders" }} />
            </li>
          </FooterColumn>

          <FooterColumn title="Our work" sections={menus.get("Our work") ?? []} />
          <FooterColumn title="For businesses" sections={menus.get("For businesses") ?? []} />
          <FooterColumn title="About" sections={menus.get("About") ?? []} />

          {/* Contact: each line only when its setting is filled in (HN-4). */}
          <div>
            <h2 className="mb-5 eyebrow text-on-dark-label">Contact</h2>
            <ul className="space-y-4">
              {contactLines(config).map(({ key, icon: Icon, text, href, prefix, external }) => (
                <li key={key} className="flex items-start gap-3">
                  <Icon aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                  {href ? (
                    <a
                      href={href}
                      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                      className="inline-flex min-h-11 items-center font-sans text-small leading-snug text-white/70 transition-colors hover:text-accent"
                    >
                      {prefix && <span className="sr-only">{prefix}</span>}
                      {text}
                    </a>
                  ) : (
                    <span className="font-sans text-small leading-snug text-white/70">{text}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* The big outlined "Kuyash" (FW-1). */}
      <FooterWordmark />

      {/* Divider */}
      <div className="mx-auto max-w-7xl 2xl:max-w-[1536px] px-6 lg:px-8">
        <div className="h-px bg-white/8" />
      </div>

      {/* Bottom Bar */}
      <div className="mx-auto max-w-7xl 2xl:max-w-[1536px] px-6 py-6 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex flex-col items-center gap-1 sm:items-start">
            <p className="font-sans text-caption text-white/60">
              © {currentYear} {SITE_CONFIG.name}.
              {registration && <> {registration}.</>} All rights reserved.
            </p>
            <p className="font-sans text-caption text-white/60">Designed &amp; built with care in Nigeria.</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
            {/* These were `href="#"`. A shop that takes card payments and
                collects addresses cannot have a Privacy Policy link that goes
                nowhere — under the NDPR that is not a cosmetic gap. The pages
                exist now and describe what this system actually does. */}
            {[
              { label: "Privacy policy", href: "/privacy" },
              { label: "Terms and conditions", href: "/terms" },
              { label: "Cookie policy", href: "/cookies" },
            ].map(({ label, href }) => (
              <Link
                key={label}
                href={href}
                className="inline-flex min-h-11 items-center font-sans text-caption text-white/60 transition-colors duration-200 hover:text-accent"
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
