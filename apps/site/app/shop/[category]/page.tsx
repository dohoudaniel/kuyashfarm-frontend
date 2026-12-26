/**
 * Product listing.
 *
 * A Server Component. The previous version was a Client Component that called
 * `getAllProducts()` — which read `localStorage` — during render. Because this
 * route is server-rendered, that threw `ReferenceError: localStorage is not
 * defined` on every request. The page still returned 200, but the HTML
 * contained no products at all: invisible to search engines, to link previews,
 * and to anyone whose JavaScript was slow (audit §3.4).
 *
 * Prices rendered here are retail, because the server has no session. Signed-in
 * customers see their own pricing after hydration, via `ProductGrid`.
 */

import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";

import { ProductGrid } from "@/components/shop/ProductGrid";
import { Breadcrumb, SectionHeader } from "@kuyash/ui";
import { fetchCategoryPublic, fetchProductsPublic } from "@kuyash/api/catalogue";
import { ApiError } from "@kuyash/api/client";
import { canonical } from "@/lib/canonical";
import { farmPicture } from "@/lib/share-card";
import { isSlug } from "@/lib/slug";

/** Once per render: the title and the page both need it (A4 FSEC-1). */
const loadCategory = cache(async (slug: string) => {
  if (!isSlug(slug)) throw new ApiError("No such category.", 404);
  return fetchCategoryPublic(slug);
});

interface PageProps {
  params: Promise<{ category: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { category: slug } = await params;

  try {
    const category = await loadCategory(slug);
    return {
      // The root template adds "| Kuyash Integrated Farm"; saying it here too
      // printed the brand twice. Open Graph has no template, so it keeps it.
      title: category.name,
      description: category.description,
      alternates: canonical(`/shop/${category.slug}`),
      openGraph: {
        title: `${category.name} — Kuyash Integrated Farm`,
        description: category.description,
        images: category.image ? [category.image] : await farmPicture(),
      },
    };
  } catch {
    return { title: "Shop" };
  }
}

/**
 * Every path is rendered on demand, as an ISR page (audit F4).
 *
 * Not for prebuilding: an empty list means no path is built ahead and the
 * build needs no API. It is here because it makes the route static, and a
 * static render completes before anything is sent. Rendered dynamically, the
 * page awaited its data inside `app/loading.tsx`'s Suspense boundary, the
 * skeleton streamed first and committed the response to 200, and `notFound()`
 * could only add a noindex tag: a soft 404. `tests/not-found-status.test.ts`.
 */
export async function generateStaticParams(): Promise<{ category: string }[]> {
  return [];
}

export default async function ShopPage({ params }: PageProps) {
  const { category: slug } = await params;

  let category;
  let products;
  try {
    [category, products] = await Promise.all([
      loadCategory(slug),
      fetchProductsPublic({ category: slug, page_size: 60 }),
    ]);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }

  return (
    <main className="min-h-screen bg-cream pb-section pt-24">
      <div className="content-container">
        <Breadcrumb
          items={[{ label: "Shop", href: "/shop" }, { label: category.name }]}
          className="mb-6"
        />
        <SectionHeader
          as="h1"
          title={category.name}
          lead={category.description || undefined}
          className="mb-8"
        />

        {/* Rendered into the HTML; ProductGrid re-fetches after hydration so
            a signed-in customer sees their own prices. */}
        <ProductGrid
          initialProducts={products.results}
          categorySlug={slug}
          categoryName={category.name}
        />
      </div>
    </main>
  );
}
