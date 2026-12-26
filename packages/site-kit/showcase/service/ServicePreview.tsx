"use client";

/**
 * The back office's preview of a service record (CMS-7, kept by SP-3): the
 * real page, its own design included, drawn from the draft, with the shop's in-stock products for
 * its category read from the browser. The preview knows a category by its
 * slug only, so it names it by the slug (as `previewRecord` does).
 */

import { useEffect, useState } from "react";
import { LazyMotion, domAnimation } from "framer-motion";

import { listProducts } from "@kuyash/api/catalogue";
import type { ShowcaseRecord } from "@kuyash/api/showcase";
import type { Product } from "@kuyash/api/types";
import { builtInService } from "../../data/services-builtin";

import { ServicePage } from "./ServicePage";
import { PRODUCE_SHOWN, categorySlugFor, serviceView } from "./view";

export function ServicePreview({ record }: { record: ShowcaseRecord }) {
  const builtIn = builtInService(record.slug);
  const slug = categorySlugFor(record, builtIn);
  const category = record.shop_category ?? (slug ? { slug, name: slug } : null);
  const [products, setProducts] = useState<{ slug: string | null; list: Product[] }>({ slug: null, list: [] });

  useEffect(() => {
    if (!slug) return;
    let live = true;
    listProducts({ category: slug, in_stock: true, page_size: PRODUCE_SHOWN * 3 })
      .then((page) => live && setProducts({ slug, list: page.results }))
      .catch(() => live && setProducts({ slug, list: [] }));
    return () => {
      live = false;
    };
  }, [slug]);

  const view = serviceView(record.slug, record, builtIn, category);
  return (
    // The admin app has no other animation, so the page's engine comes with it.
    <LazyMotion features={domAnimation}>
      <ServicePage record={record} view={view} products={products.slug === slug ? products.list : []} />
    </LazyMotion>
  );
}
