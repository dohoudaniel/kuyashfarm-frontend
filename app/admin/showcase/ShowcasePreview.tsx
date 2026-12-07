"use client";

/**
 * The real public page, drawn with a draft record (Phase 6, CMS-7).
 *
 * Each service and project page is a Client Component that reads its record
 * from `ShowcaseProvider`, so the preview is the page itself with the record
 * being edited put in the provider. Nothing is published to show it, and it
 * shows exactly what a visitor would see, built-in sections included.
 */

import dynamic from "next/dynamic";
import type { ComponentType } from "react";

import { ShowcaseProvider } from "@/components/showcase/ShowcaseContext";
import type { ShowcaseRecord } from "@/lib/api/showcase";

const loading = () => <p className="p-6 text-sm text-gray-500">Loading the page…</p>;

const PAGES: Record<string, ComponentType> = {
  poultry: dynamic(() => import("@/app/services/poultry/page"), { loading }),
  "crop-vegetable-production": dynamic(
    () => import("@/app/services/crop-vegetable-production/page"),
    { loading },
  ),
  "fish-farming": dynamic(() => import("@/app/services/fish-farming/page"), { loading }),
  "groundnut-oil-production": dynamic(
    () => import("@/app/services/groundnut-oil-production/page"),
    { loading },
  ),
  livestock: dynamic(() => import("@/app/services/livestock/page"), { loading }),
  "palm-oil-production": dynamic(() => import("@/app/services/palm-oil-production/page"), {
    loading,
  }),
  "paper-crate-manufacturing": dynamic(
    () => import("@/app/services/paper-crate-manufacturing/page"),
    { loading },
  ),
  "palm-oil-refinery": dynamic(() => import("@/app/projects/palm-oil-refinery/page"), {
    loading,
  }),
  "slaughter-house": dynamic(() => import("@/app/projects/slaughter-house/page"), { loading }),
  "soap-tissue-factory": dynamic(() => import("@/app/projects/soap-tissue-factory/page"), {
    loading,
  }),
  "water-factory": dynamic(() => import("@/app/projects/water-factory/page"), { loading }),
};

export function ShowcasePreview({ record }: { record: ShowcaseRecord }) {
  const Page = PAGES[record.slug];
  if (!Page) return <p className="text-sm text-gray-600">This page has no preview.</p>;
  return (
    <div
      role="region"
      aria-label="Preview"
      className="overflow-hidden rounded-2xl border border-gray-200 bg-white"
    >
      <ShowcaseProvider record={record}>
        <Page />
      </ShowcaseProvider>
    </div>
  );
}
