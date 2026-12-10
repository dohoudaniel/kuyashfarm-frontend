"use client";

/**
 * The real public page, drawn with a draft record (Phase 6, CMS-7).
 *
 * Since Phase 7 step 4 each kind is one template (SP-3, SP-4, SP-6), so the
 * preview draws that template from the record being edited. Nothing is
 * published to show it, and it shows exactly what a visitor would see,
 * built-in content included. A record with a new address previews too.
 */

import dynamic from "next/dynamic";

import { projectView } from "@kuyash/site-kit/projects/content";
import type { ShowcaseRecord } from "@kuyash/api/showcase";

const loading = () => <p className="p-6 text-small text-body">Loading the page…</p>;

// Every project, built in or not, is the one template (SP-6).
const ProjectTemplate = dynamic(
  () => import("@kuyash/site-kit/projects/ProjectTemplate").then((mod) => mod.ProjectTemplate),
  { loading },
);

// Every service, built in or not, is the one template (SP-4).
const ServicePreview = dynamic(
  () => import("@kuyash/site-kit/showcase/service/ServicePreview").then((mod) => mod.ServicePreview),
  { loading },
);

export function ShowcasePreview({ record }: { record: ShowcaseRecord }) {
  const view = record.kind === "PROJECT" ? projectView(record.slug, record) : null;
  return (
    <div role="region" aria-label="Preview" className="overflow-hidden rounded-card border border-border bg-white">
      {record.kind === "PROJECT" ? view && <ProjectTemplate view={view} /> : <ServicePreview record={record} />}
    </div>
  );
}
