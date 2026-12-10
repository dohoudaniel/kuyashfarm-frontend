/**
 * What a project page and the `/projects` cards show (SP-6): the built-in
 * content with the published record merged in, field by field, as the old
 * pages did (CMS-7). A record's title, summary, hero image, status, target,
 * steps and FAQs win when set; stats and items come only from the record.
 */

import type { ProjectStatus, ShowcaseRecord, ShowcaseSummary } from "@kuyash/api/showcase";
import { BUILT_IN_PROJECT_CONTENT, builtInProject } from "@/lib/data/projects-builtin";
import { mergeRecords, recordFaqs, recordSteps } from "@/lib/showcase";

export interface ProjectView {
  slug: string;
  title: string;
  summary: string;
  status: ProjectStatus | null;
  target: string;
  /** The record's own hero image, which wins over the place. */
  heroImage: string | null;
  heroPlace?: string;
  whatItIsPlace?: string;
  whatItIs: string[];
  steps: { title: string; text: string }[];
  whyItMatters: string[];
  faqs: { question: string; answer: string }[];
  stats: { label: string; value: string }[];
  items: { name: string; text: string; image: string | null }[];
}

/**
 * The page for a slug, or null when there is none: not built in, and no
 * published project record.
 */
export function projectView(slug: string, record: ShowcaseRecord | null): ProjectView | null {
  const own = record && record.kind === "PROJECT" && record.slug === slug ? record : null;
  const builtIn = builtInProject(slug);
  if (!builtIn && !own) return null;

  return {
    slug,
    title: own?.title || builtIn!.title,
    summary: own?.summary || builtIn?.summary || "",
    status: own?.project_status || builtIn?.status || null,
    target: own?.project_target || builtIn?.target || "",
    heroImage: own?.hero_image ?? null,
    heroPlace: builtIn?.photos.hero,
    whatItIsPlace: builtIn?.photos.whatItIs,
    whatItIs: builtIn?.whatItIs ?? [],
    steps: recordSteps(own, builtIn?.steps ?? [], (step) => ({ title: step.title, text: step.text })),
    whyItMatters: builtIn?.whyItMatters ?? [],
    faqs: recordFaqs(own, builtIn?.faqs ?? [], (faq) => ({ question: faq.question, answer: faq.answer })),
    stats: own?.stats ?? [],
    items: own?.items ?? [],
  };
}

export interface ProjectCardEntry {
  slug: string;
  title: string;
  status: ProjectStatus | null;
  target: string;
  heroImage: string | null;
  heroPlace?: string;
}

/** Every project for `/projects`: built in, records merged in, in sort order. */
export function projectIndexEntries(records: ShowcaseSummary[]): ProjectCardEntry[] {
  return mergeRecords<ProjectCardEntry>(
    BUILT_IN_PROJECT_CONTENT.map((project) => ({
      slug: project.slug,
      entry: {
        slug: project.slug,
        title: project.title,
        status: project.status,
        target: project.target,
        heroImage: null,
        heroPlace: project.photos.hero,
      },
    })),
    records,
    "PROJECT",
    (record, builtIn) => ({
      slug: record.slug,
      title: record.title || builtIn?.title || record.slug,
      status: record.project_status || builtIn?.status || null,
      target: record.project_target || builtIn?.target || "",
      heroImage: record.hero_image,
      heroPlace: builtIn?.heroPlace,
    }),
  );
}
