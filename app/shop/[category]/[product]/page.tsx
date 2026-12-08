/**
 * Product detail.
 *
 * A route the prototype never had — products were terminal cards with nowhere
 * to click through to, which is a meaningful gap for a shop that wants to be
 * found. Server-rendered, so the description and price are in the HTML.
 */

import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import { ProductDetailClient } from "@/components/shop/ProductDetailClient";
import { fetchProductPublic } from "@/lib/api/catalogue";
import { ApiError } from "@/lib/api/client";
import { canonical } from "@/lib/canonical";

interface PageProps {
  params: Promise<{ category: string; product: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { product: slug } = await params;
  try {
    const product = await fetchProductPublic(slug);
    return {
      // The root template adds the brand (see the category page).
      title: product.name,
      description: product.description || product.long_description.slice(0, 160),
      // The category the API names, whatever the request said (F5).
      alternates: canonical(`/shop/${product.category_slug}/${product.slug}`),
      openGraph: {
        title: product.name,
        description: product.description,
        images: product.primary_image ? [product.primary_image] : undefined,
      },
    };
  } catch {
    return { title: "Product" };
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
export async function generateStaticParams(): Promise<{ category: string; product: string }[]> {
  return [];
}

export default async function ProductPage({ params }: PageProps) {
  const { category, product: slug } = await params;

  let product;
  try {
    product = await fetchProductPublic(slug);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }

  // One address per product (audit F5). The category segment used to be
  // ignored, so any slug there served an indexable copy of this page. The API
  // says which category the product is in; anything else redirects there.
  if (product.category_slug !== category) {
    permanentRedirect(`/shop/${product.category_slug}/${product.slug}`);
  }

  return (
    <>
      <main className="min-h-screen bg-white pt-24 pb-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <ProductDetailClient initialProduct={product} categorySlug={category} />
        </div>
      </main>
    </>
  );
}
