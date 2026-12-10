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
const PHOTO = "object-cover transition-transform duration-300 group-hover:scale-105";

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
              <li key={category.id}>
                <Link
                  href={`/shop/${category.slug}`}
                  className="group flex h-full flex-col overflow-hidden rounded-card border border-border bg-white transition-all duration-300 hover:border-brand-border hover:shadow-card-hover"
                >
                  <div className="relative aspect-4/3 overflow-hidden bg-tone-neutral-bg">
                    <CategoryPhoto category={category} />
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-5">
                    <h2 className="font-serif text-h4 font-bold text-ink">{category.name}</h2>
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
