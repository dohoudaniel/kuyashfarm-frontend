/**
 * Category listing (SH-4).
 *
 * A Server Component reading the live catalogue. It previously mapped over a
 * `FARM_CATEGORIES` constant, so the categories a customer saw were whatever
 * was hardcoded in the bundle at build time — deactivate a category in the
 * back office and the shop kept advertising it.
 *
 * Each category is one card and one link: the photo (the category's own image,
 * else the built-in place from the route comparison), the name once, and the
 * product count the API gives.
 */

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Leaf } from "lucide-react";

import { EmptyState, SectionHeader } from "@kuyash/ui";
import { fetchCategoriesPublic } from "@kuyash/api/catalogue";
import type { Category } from "@kuyash/api/types";
import { canonical } from "@/lib/canonical";
import { SitePhoto } from "@kuyash/site-kit/site-photos/SitePhoto";
import { placeFor } from "@kuyash/site-kit/site-photos/registry";

export const metadata: Metadata = {
  alternates: canonical("/categories"),
  title: "Shop by category",
  description:
    "Fresh vegetables, fruits, poultry, dairy, grains and fish from Kuyash Integrated Farm.",
};

const SIZES = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw";
const PHOTO =
  "object-cover transition-transform duration-500 group-hover:scale-105 group-has-[:focus-visible]:scale-105 motion-reduce:transform-none";

function CategoryPhoto({ category }: { category: Category }) {
  // DESIGN's photograph is the place's built-in file; the category's own
  // image wins over it (owner, 8 December).
  if (placeFor(`categories.${category.slug}`)) {
    return (
      <SitePhoto
        place={`categories.${category.slug}`}
        override={category.image}
        overrideAlt={category.name}
        fill
        sizes={SIZES}
        className={PHOTO}
      />
    );
  }
  if (category.image) {
    return <Image src={category.image} alt={category.name} fill sizes={SIZES} className={PHOTO} />;
  }
  // No photograph anywhere: a plain tile. The name is printed below, once.
  return (
    <div className="flex h-full items-center justify-center text-tone-neutral">
      <Leaf className="h-8 w-8" aria-hidden />
    </div>
  );
}

export default async function CategoriesPage() {
  const categories = await fetchCategoriesPublic();

  return (
    <main className="min-h-screen bg-cream pb-section pt-28">
      <div className="content-container">
        <SectionHeader
          as="h1"
          eyebrow="Shop"
          title="Shop fresh from the farm"
          lead="Vegetables, fruit, fish, poultry and more from our integrated farm. Pick a category to see what is in stock."
          className="mb-12"
        />

        {categories.length === 0 ? (
          <EmptyState
            title="Our catalogue is being updated."
            description="Please check back shortly, or ask us what is available today."
            action={{ label: "Contact us", href: "/contact" }}
          />
        ) : (
          <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category) => (
              // The card lights up on hover and on keyboard focus, like DESIGN's:
              // it lifts, a green wash comes over the photograph and a glow
              // shows beneath it. The glow sits beside the link so the lifted
              // card never paints over it.
              <li key={category.id} className="group relative isolate h-full">
                <span
                  aria-hidden="true"
                  data-light="glow"
                  className="pointer-events-none absolute -bottom-4 left-1/2 -z-10 h-14 w-4/5 -translate-x-1/2 rounded-full bg-primary/55 opacity-0 blur-xl transition-opacity duration-300 group-hover:opacity-100 group-has-[:focus-visible]:opacity-100"
                />
                <Link
                  href={`/shop/${category.slug}`}
                  className="flex h-full flex-col overflow-hidden rounded-card border border-border bg-white transition-[translate,border-color,box-shadow] duration-300 hover:-translate-y-1.5 hover:border-brand-border hover:shadow-card-hover focus-visible:-translate-y-1.5 focus-visible:border-brand-border focus-visible:shadow-card-hover motion-reduce:transform-none motion-reduce:transition-none"
                >
                  <div className="relative aspect-4/3 overflow-hidden bg-tone-neutral-bg">
                    <CategoryPhoto category={category} />
                    <span
                      aria-hidden="true"
                      data-light="wash"
                      className="pointer-events-none absolute inset-0 bg-linear-to-br from-primary/50 via-primary/15 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-has-[:focus-visible]:opacity-100"
                    />
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-5">
                    <h2 className="font-serif text-h4 font-bold text-ink transition-colors duration-300 group-hover:text-primary group-has-[:focus-visible]:text-primary">
                      {category.name}
                    </h2>
                    {category.description && (
                      <p className="line-clamp-2 text-small text-body">{category.description}</p>
                    )}
                    <p className="mt-auto flex items-center gap-2 pt-2 text-small font-semibold text-label">
                      <span>
                        {category.product_count} {category.product_count === 1 ? "product" : "products"}
                      </span>
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
