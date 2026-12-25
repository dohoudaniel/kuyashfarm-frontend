"use client";

/**
 * What the seven designed service pages share: the motion presets, the back
 * link, the buttons that lead to the shop, the shop's live products, the
 * contact strip and the accordion panel. The layouts themselves are each
 * page's own.
 */

import { useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, ChevronDown, PackageOpen, PlayCircle } from "lucide-react";

import type { Product } from "@kuyash/api/types";
import { ease as EASE } from "@kuyash/theme/tokens";
import { Container, EmptyState, ProductCard, cx } from "@kuyash/ui";

import { EmailLink, PhoneLink } from "../../../contact/ContactLink";
import { useStoreConfig } from "../../../contact/StoreConfigContext";
import { shared } from "../../../data/service-pages/shared";
import { mailtoHref, telHref } from "../../../lib/contact";
import { AddToCartButton } from "../../../shop/AddToCartButton";
import { inStock, lowerFirst, type ServiceCategory } from "../view";

export const ENQUIRE_HREF = "/contact";

/** A block that rises into place as it is scrolled to. */
export const FADE_UP = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
  transition: { duration: 0.6, ease: EASE },
} as const;

/**
 * The hero's entrance. It moves but does not fade: the first screen's words
 * are readable in the server's HTML, before any script has run.
 */
export const heroIn = (y: number, delay = 0, duration = 0.85) =>
  ({
    initial: { y },
    animate: { y: 0 },
    transition: { duration, delay, ease: EASE },
  }) as const;

export function BackLink({ onPhoto = false }: { onPhoto?: boolean }) {
  return (
    <nav aria-label="Breadcrumb">
      <Link
        href="/#services"
        className={cx(
          "inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 px-5 py-2.5 font-sans text-sm text-white backdrop-blur-md transition-colors",
          // On a bright photograph the pill needs a shade of its own to be read.
          onPhoto ? "bg-dark/50 hover:bg-dark/65" : "bg-white/5 hover:bg-white/10",
        )}
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> {shared.back}
      </Link>
    </nav>
  );
}

/**
 * A link to the shelf this page sells from, in the page's own words. With no
 * category to list (the shop has none, or the API is down) it offers an
 * enquiry instead of a shelf that is not there.
 */
export function ShopLink({
  category,
  children,
  className,
  icon = "h-4 w-4",
}: {
  category: ServiceCategory | null;
  children: ReactNode;
  className: string;
  icon?: string;
}) {
  return (
    <Link href={category ? `/shop/${category.slug}` : ENQUIRE_HREF} className={className}>
      {category ? children : "Enquire"} <ArrowRight className={icon} aria-hidden />
    </Link>
  );
}

/** The record's video, when staff set one; the built-in pages have none. */
export function HeroVideoLink({ href }: { href: string | null }) {
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 px-5 py-3.5 text-sm font-semibold text-white transition-colors duration-200 hover:border-white/40"
    >
      <PlayCircle className="h-4 w-4" aria-hidden /> Watch the video
    </a>
  );
}

/**
 * What the shop has from this division today: up to four in-stock products
 * with their real prices, or a plain empty state. Nothing at all when the
 * page has no shop category.
 */
export function LiveProduce({
  category,
  products,
  className,
}: {
  category: ServiceCategory | null;
  products: Product[];
  className?: string;
}) {
  const headingId = useId();
  if (!category) return null;
  const name = lowerFirst(category.name);
  const href = `/shop/${category.slug}`;
  const shown = inStock(products);

  return (
    <section aria-labelledby={headingId} className={className}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <h3 id={headingId} className="font-serif text-xl font-bold text-dark">
          In the shop now
        </h3>
        {shown.length > 0 && (
          <Link
            href={href}
            className="inline-flex min-h-11 items-center gap-2 font-sans text-sm font-semibold text-brand transition-colors hover:text-dark"
          >
            Shop {name} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        )}
      </div>
      {shown.length > 0 ? (
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {shown.map((product) => (
            <li key={product.id}>
              <ProductCard
                product={product}
                headingLevel="h4"
                className="h-full"
                action={<AddToCartButton slug={product.slug} name={product.name} />}
              />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={PackageOpen}
          title={`Nothing from ${name} is in stock right now.`}
          description="New harvests are added to the shop as they come in."
          action={{ label: `Shop ${name}`, href }}
        />
      )}
    </section>
  );
}

/**
 * Phone, email and place in the closing band. Phone and email come from the
 * store settings (D-07); one the owner has not filled in leaves no line.
 */
export function ContactStrip({ className }: { className?: string }) {
  const config = useStoreConfig();
  const phone = telHref(config?.support_phone) ? config?.support_phone : null;
  const email = mailtoHref(config?.support_email) ? config?.support_email : null;
  const link = "inline-flex min-h-11 items-center hover:text-gold transition-colors";
  const labels = shared.contact;

  return (
    <dl
      className={cx(
        "inline-flex flex-wrap justify-center gap-6 rounded-2xl border border-white/15 bg-white/5 px-8 py-5 backdrop-blur-sm",
        className,
      )}
    >
      {phone && (
        <ContactLine label={labels.phone}>
          <PhoneLink value={phone} className={link} />
        </ContactLine>
      )}
      {email && (
        <ContactLine label={labels.email}>
          <EmailLink value={email} className={link} />
        </ContactLine>
      )}
      <ContactLine label={labels.location}>
        <span className="inline-flex min-h-11 items-center">{labels.place}</span>
      </ContactLine>
    </dl>
  );
}

function ContactLine({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="text-center">
      <dt className="eyebrow text-on-dark-label">{label}</dt>
      <dd className="font-sans text-sm font-semibold text-white">{children}</dd>
    </div>
  );
}

/**
 * One row of an accordion: a heading holding the button, and the panel it
 * controls. The panel stays in the page while closed, so search engines have
 * its text, but is `inert`: out of reach of the keyboard and of assistive
 * technology.
 */
export function Disclosure({
  open,
  onToggle,
  header,
  buttonClassName,
  panelClassName,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  header: ReactNode;
  buttonClassName: string;
  panelClassName: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <>
      <h3>
        <button
          type="button"
          id={`${id}-button`}
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          onClick={onToggle}
          className={cx("min-h-11 w-full text-left", buttonClassName)}
        >
          {header}
        </button>
      </h3>
      <div
        id={`${id}-panel`}
        role="region"
        aria-labelledby={`${id}-button`}
        inert={!open}
        className={cx(
          "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div className={panelClassName}>{children}</div>
        </div>
      </div>
    </>
  );
}

/**
 * The questions, as on Ejiro's poultry page. The other pages have none of
 * their own and show this only when a record brings some.
 */
export function FaqSection({ faqs, text }: { faqs: { q: string; a: string }[]; text?: string }) {
  const [open, setOpen] = useState<number | null>(null);
  if (faqs.length === 0) return null;

  return (
    <section className="border-b border-border bg-cream py-20">
      <Container>
        <div className="grid gap-14 lg:grid-cols-[320px_1fr]">
          <motion.div {...FADE_UP}>
            <p className="eyebrow mb-4 text-label">{shared.faq.eyebrow}</p>
            <h2
              className="mb-5 font-serif font-bold leading-tight text-dark"
              style={{ fontSize: "clamp(1.7rem, 2.5vw, 2.4rem)" }}
            >
              {shared.faq.heading}
            </h2>
            {text && <p className="font-sans text-sm leading-relaxed text-gray-500">{text}</p>}
          </motion.div>

          <div className="space-y-3">
            {faqs.map((item, i) => {
              const isOpen = open === i;
              return (
                <motion.div
                  key={`${item.q}-${i}`}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: i * 0.07, ease: EASE }}
                  className={cx(
                    "overflow-hidden rounded-2xl border transition-colors duration-200",
                    isOpen ? "border-brand-border" : "border-border hover:border-brand-border",
                  )}
                >
                  <Disclosure
                    open={isOpen}
                    onToggle={() => setOpen(isOpen ? null : i)}
                    buttonClassName={cx(
                      "flex items-center justify-between gap-5 px-6 py-5",
                      isOpen ? "bg-brand-bg" : "bg-white",
                    )}
                    panelClassName="border-t border-brand-border bg-brand-bg px-6 pt-2 pb-5"
                    header={
                      <>
                        <span className="font-serif text-sm font-bold text-dark">{item.q}</span>
                        <ChevronDown
                          aria-hidden
                          className={cx("h-4 w-4 shrink-0 text-muted transition-transform duration-200", isOpen && "rotate-180")}
                        />
                      </>
                    }
                  >
                    <p className="font-sans text-sm leading-relaxed text-gray-600">{item.a}</p>
                  </Disclosure>
                </motion.div>
              );
            })}
          </div>
        </div>
      </Container>
    </section>
  );
}
