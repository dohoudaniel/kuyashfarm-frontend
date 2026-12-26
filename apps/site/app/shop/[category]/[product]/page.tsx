/**
 * Product detail.
 *
 * A route the prototype never had — products were terminal cards with nowhere
 * to click through to, which is a meaningful gap for a shop that wants to be
 * found. Server-rendered, so the description and price are in the HTML.
 */

import type { Metadata } from "next";
import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";

import { DeliveryInfoBlock } from "@/components/shop/DeliveryInfoBlock";
import { ProductDetailClient } from "@/components/shop/ProductDetailClient";
import { RecentlyViewed } from "@/components/shop/RecentlyViewed";
import { RelatedProductsList } from "@/components/shop/RelatedProducts";
import { pickRelated } from "@/components/shop/related";
import { Breadcrumb } from "@kuyash/ui";
import { fetchProductPublic, fetchProductsPublic } from "@kuyash/api/catalogue";
import { ApiError } from "@kuyash/api/client";
import { canonical } from "@/lib/canonical";
import { StructuredData } from "@/components/StructuredData";
import { productData } from "@/lib/structured-data";
import { farmPicture } from "@/lib/share-card";
import { isSlug } from "@/lib/slug";
import { fetchDelivery } from "@kuyash/api/delivery";
import type { ProductDetail } from "@kuyash/api/types";

/** Once per render: the title and the page both need it (A4 FSEC-1). */
const loadProduct = cache(async (slug: string): Promise<ProductDetail> => {
  if (!isSlug(slug)) throw new ApiError("No such product.", 404);
  return fetchProductPublic(slug);
});

interface PageProps {
  params: Promise<{ category: string; product: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { product: slug } = await params;
  try {
    const product = await loadProduct(slug);
    return {
      // The root template adds the brand (see the category page).
      title: product.name,
      description: product.description || product.long_description.slice(0, 160),
      // The category the API names, whatever the request said (F5).
      alternates: canonical(`/shop/${product.category_slug}/${product.slug}`),
      openGraph: {
        title: product.name,
        description: product.description,
        images: product.primary_image ? [product.primary_image] : await farmPicture(),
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
    product = await loadProduct(slug);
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
    <main className="min-h-screen bg-white pt-24">
      <StructuredData data={productData(product)} />
      <div className="content-container pb-section">
        <Breadcrumb
          items={[
            { label: "Shop", href: "/shop" },
            { label: product.category_name, href: `/shop/${product.category_slug}` },
            { label: product.name },
          ]}
          className="mb-6"
        />
        <ProductDetailClient initialProduct={product} categorySlug={category} delivery={<Delivery />} />
        <Related product={product} />
      </div>
      <RecentlyViewed exclude={product.slug} />
    </main>
  );
}

/** Delivery days, threshold, areas and rates (SH-2); nothing when unset. */
async function Delivery() {
  return <DeliveryInfoBlock info={await fetchDelivery()} />;
}

/**
 * Up to four from the same category, in stock first; only in-stock ones for a
 * sold-out product. A failure here leaves the section out, never the page.
 */
async function Related({ product }: { product: ProductDetail }) {
  let products;
  try {
    products = (await fetchProductsPublic({ category: product.category_slug, page_size: 24 })).results;
  } catch {
    return null;
  }
  const soldOut = product.available_stock <= 0;
  return (
    <RelatedProductsList
      products={pickRelated(products, product.slug, soldOut)}
      categoryName={product.category_name}
      soldOut={soldOut}
    />
  );
}
