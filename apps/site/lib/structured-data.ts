import type { AcademyClassDetail } from "@kuyash/api/academy";
import type { ProductDetail, StoreConfig } from "@kuyash/api/types";

import type { BlogPost } from "@/lib/api/blog";
import { SITE_URL } from "@/lib/site";

/**
 * What each kind of page tells a search engine (A4 FSEC-11), in schema.org's
 * words. Only what the page shows: an unset value is left out (`undefined`
 * does not reach the JSON), never guessed.
 */
const CONTEXT = "https://schema.org";
const FARM = { "@type": "Organization", name: "Kuyash Integrated Farm", url: SITE_URL } as const;

const absolute = (url: string | null | undefined) => (url ? new URL(url, SITE_URL).href : undefined);

export function productData(product: ProductDetail) {
  return {
    "@context": CONTEXT,
    "@type": "Product",
    name: product.name,
    description: product.description || product.long_description || undefined,
    image: absolute(product.primary_image),
    sku: product.sku || undefined,
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}/shop/${product.category_slug}/${product.slug}`,
      price: product.unit_price,
      priceCurrency: "NGN",
      availability: `${CONTEXT}/${product.available_stock > 0 ? "InStock" : "OutOfStock"}`,
      seller: FARM,
    },
  };
}

const ATTENDANCE: Record<string, string> = { ONLINE: "Online", HYBRID: "Mixed" };

export function classData(cls: AcademyClassDetail) {
  const url = `${SITE_URL}/academy/classes/${cls.slug}`;
  const online = { "@type": "VirtualLocation", url };
  const place = { "@type": "Place", name: cls.location, address: cls.location };
  return {
    "@context": CONTEXT,
    "@type": "EducationEvent",
    name: cls.title,
    description: cls.description || undefined,
    image: absolute(cls.image),
    startDate: cls.scheduled_date,
    eventStatus: `${CONTEXT}/EventScheduled`,
    eventAttendanceMode: `${CONTEXT}/${ATTENDANCE[cls.format] ?? "Offline"}EventAttendanceMode`,
    location: cls.format === "ONLINE" ? online : cls.format === "HYBRID" ? [place, online] : place,
    organizer: FARM,
    performer: cls.instructor_name ? { "@type": "Person", name: cls.instructor_name } : undefined,
    offers: {
      "@type": "Offer",
      url,
      price: cls.price,
      priceCurrency: "NGN",
      availability: `${CONTEXT}/${cls.is_full || !cls.is_open_for_registration ? "SoldOut" : "InStock"}`,
    },
  };
}

export function articleData(post: BlogPost) {
  return {
    "@context": CONTEXT,
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt || undefined,
    image: absolute(post.cover_image),
    datePublished: post.published_at,
    author: post.author_name ? { "@type": "Person", name: post.author_name } : FARM,
    publisher: FARM,
    mainEntityOfPage: `${SITE_URL}/blog/${post.slug}`,
  };
}

export function farmData(config: StoreConfig | null) {
  return {
    "@context": CONTEXT,
    ...FARM,
    "@type": "LocalBusiness",
    logo: `${SITE_URL}/icon.png`,
    image: `${SITE_URL}/opengraph-image`,
    telephone: config?.support_phone || undefined,
    email: config?.support_email || undefined,
    address: config?.address || undefined,
    hasMap: config?.map_url || undefined,
  };
}
