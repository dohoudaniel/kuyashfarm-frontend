/**
 * The template for a service staff publish under a new address (Phase 7 step
 * 4, SP-4; spec 12 and audit §6.2, D-13). The seven built-in services have a
 * design each since 25 December 2026 (`./designs`, chosen by `./ServicePage`).
 * It draws a `ServiceView` (the record over the built-in
 * page, `./view.ts`) and the shop's products for its category. The blocks, in
 * order:
 *
 * 1. hero: photograph with a bottom scrim, the h1, one sentence, and
 *    "Shop <category>" or "Enquire", plus the record's video link;
 * 2. breadcrumb in the normal flow, "Our services › <division>" (D-16);
 * 3. stats: only the record's, and absent without them;
 * 4. what we produce: up to four in-stock products with "Add", or an empty
 *    state linking to the category, or (no category) the items and "Enquire";
 * 5. how we do it: the steps;
 * 6. questions: the FAQ accordion;
 * 7. a closing band with "Shop <category>" and "Enquire".
 *
 * No data fetching here: the page fetches, so the back-office preview can
 * draw the same template from a draft. No hook either, so it renders on the
 * server; the accordion, the add buttons and the contact line are client
 * islands.
 */

import { PackageOpen, PlayCircle } from "lucide-react";

import { AddToCartButton } from "../../shop/AddToCartButton";
import { SitePhoto } from "../../site-photos/SitePhoto";
import { Breadcrumb, Button, EmptyState, ProductCard, SectionHeader } from "@kuyash/ui";
import type { Product } from "@kuyash/api/types";

import { ServiceContactLine } from "./ServiceContactLine";
import { ServiceFaq } from "./ServiceFaq";
import { inStock, lowerFirst, type ServiceView } from "./view";

/** Where "Enquire" goes. The contact form has no subject preset to pass the division to. */
export const ENQUIRE_HREF = "/contact";

/** A record's hero picture with no place of its own still needs a place for SitePhoto's fallback. */
const FALLBACK_PLACE = "home.services.other";

export function ServiceTemplate({ view, products }: { view: ServiceView; products: Product[] }) {
  const category = view.category;
  const shopLabel = category ? `Shop ${lowerFirst(category.name)}` : null;
  const shopHref = category ? `/shop/${category.slug}` : null;
  const shown = inStock(products);
  const hasPhoto = Boolean(view.heroImage || view.heroPlace);

  return (
    <main className="bg-cream">
      {/* 1. Hero */}
      <section className="relative isolate flex min-h-[70vh] items-end overflow-hidden bg-dark">
        {hasPhoto && (
          <SitePhoto
            place={view.heroPlace ?? FALLBACK_PLACE}
            override={view.heroImage}
            overrideAlt=""
            fill
            priority
            sizes="100vw"
            className="-z-10 object-cover"
          />
        )}
        {/* A top shade keeps the transparent header readable; the bottom scrim carries the text. */}
        <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-40 bg-gradient-to-b from-dark/70 to-transparent" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-dark via-dark/70 to-transparent" />

        <div className="content-container w-full pb-section pt-40">
          <h1 className="max-w-3xl font-serif text-h2 font-bold text-white md:text-display">{view.title}</h1>
          {view.summary && <p className="mt-4 max-w-2xl text-lead text-on-dark-body">{view.summary}</p>}
          <div className="mt-8 flex flex-wrap gap-3">
            {shopHref ? (
              <Button href={shopHref} onDark>
                {shopLabel}
              </Button>
            ) : (
              <Button href={ENQUIRE_HREF} onDark>
                Enquire
              </Button>
            )}
            {view.heroVideo && (
              <Button href={view.heroVideo} variant="secondary" onDark external>
                <PlayCircle className="h-4 w-4" aria-hidden />
                Watch the video
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* 2. Breadcrumb, in the flow */}
      <div className="border-b border-border bg-cream">
        <div className="content-container">
          <Breadcrumb items={[{ label: "Our services", href: "/#services" }, { label: view.title }]} />
        </div>
      </div>

      {/* 3. Stats: the record's only */}
      {view.stats.length > 0 && (
        <section aria-label="Figures" className="border-b border-border bg-white py-12">
          <div className="content-container">
            <dl className="grid grid-cols-2 gap-6 md:grid-cols-4">
              {view.stats.map((stat, i) => (
                <div key={`${stat.label}-${i}`} className="flex flex-col-reverse gap-1">
                  <dt className="text-small text-body">{stat.label}</dt>
                  <dd className="font-serif text-h3 font-bold text-ink">{stat.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      )}

      {/* 4. What we produce */}
      <section aria-labelledby="produce-heading" className="bg-white py-section">
        <div className="content-container">
          <SectionHeader
            id="produce-heading"
            title="What we produce"
            action={
              shopHref && shown.length > 0 ? (
                <Button href={shopHref} variant="secondary">
                  {shopLabel}
                </Button>
              ) : !shopHref && view.items.length > 0 ? (
                <Button href={ENQUIRE_HREF} variant="secondary">
                  Enquire
                </Button>
              ) : undefined
            }
          />
          <div className="mt-10">
            {shopHref && shown.length > 0 && (
              <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {shown.map((product) => (
                  <li key={product.id}>
                    <ProductCard product={product} className="h-full" action={<AddToCartButton slug={product.slug} name={product.name} />} />
                  </li>
                ))}
              </ul>
            )}
            {shopHref && shown.length === 0 && (
              <EmptyState
                icon={PackageOpen}
                title={`Nothing from ${lowerFirst(category!.name)} is in stock right now.`}
                description="New harvests are added to the shop as they come in."
                action={{ label: shopLabel!, href: shopHref }}
              />
            )}
            {!shopHref && view.items.length > 0 && (
              <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {view.items.map((item, i) => (
                  <li key={`${item.name}-${i}`} className="flex h-full flex-col overflow-hidden rounded-card border border-border bg-white">
                    {(item.image || item.place) && (
                      <div className="relative aspect-[4/3] bg-tone-neutral-bg">
                        <SitePhoto
                          place={item.place ?? FALLBACK_PLACE}
                          override={item.image}
                          overrideAlt={item.name}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                          className="object-cover"
                        />
                      </div>
                    )}
                    <div className="flex flex-col gap-2 p-5">
                      <h3 className="text-lead font-semibold text-ink">{item.name}</h3>
                      {item.text && <p className="text-base text-body">{item.text}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {!shopHref && view.items.length === 0 && (
              <EmptyState
                title="Nothing is listed here yet."
                description="Tell us what you are looking for and we will reply."
                action={{ label: "Enquire", href: ENQUIRE_HREF }}
              />
            )}
          </div>
        </div>
      </section>

      {/* 5. How we do it */}
      {view.steps.length > 0 && (
        <section aria-labelledby="steps-heading" className="bg-cream py-section">
          <div className="content-container">
            <SectionHeader id="steps-heading" title="How we do it" />
            <ol className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {view.steps.map((step, i) => (
                <li key={`${step.title}-${i}`} className="flex gap-4 rounded-card border border-border bg-white p-6">
                  <span
                    aria-hidden
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-brand-bg font-semibold text-label"
                  >
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="text-lead font-semibold text-ink">{step.title}</h3>
                    {step.text && <p className="mt-2 text-base text-body">{step.text}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {/* 6. Questions */}
      {view.faqs.length > 0 && (
        <section aria-labelledby="faq-heading" className="bg-white py-section">
          <div className="content-container grid gap-10 lg:grid-cols-[1fr_2fr]">
            <SectionHeader id="faq-heading" title="Questions" />
            <ServiceFaq faqs={view.faqs} />
          </div>
        </section>
      )}

      {/* 7. Buy or enquire */}
      <section aria-labelledby="close-heading" className="border-t border-border bg-brand-bg py-section">
        <div className="content-container text-center">
          <SectionHeader
            id="close-heading"
            align="center"
            title={shopHref ? "Buy from the farm" : "Talk to us"}
            lead={
              shopHref
                ? "Order in the shop, or send us an enquiry for larger or regular orders."
                : "Send us an enquiry with what you need, and we will reply with availability and a price."
            }
          />
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {shopHref && <Button href={shopHref}>{shopLabel}</Button>}
            <Button href={ENQUIRE_HREF} variant={shopHref ? "secondary" : "primary"}>
              Enquire
            </Button>
          </div>
          <ServiceContactLine />
        </div>
      </section>
    </main>
  );
}
