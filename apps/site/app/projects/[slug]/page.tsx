import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ProjectTemplate } from "@kuyash/site-kit/projects/ProjectTemplate";
import { projectView } from "@kuyash/site-kit/projects/content";
import { fetchShowcaseRecord } from "@kuyash/api/showcase";
import { sitePhoto } from "@kuyash/site-kit/site-photos/fetch";
import { canonical } from "@/lib/canonical";
import { BUILT_IN_PROJECT_CONTENT, builtInProject } from "@kuyash/site-kit/data/projects-builtin";
import { SITE_URL } from "@/lib/site";

/**
 * Every project page (SP-3, spec 12): it replaced the four hand-built page
 * folders, at the same addresses.
 *
 * A slug is served when it is built in or has a published project record;
 * anything else is a 404. The built-in slugs are pre-rendered. A record
 * published under a new slug renders on its first request (dynamicParams is
 * left on) and is cached like the rest: `fetchShowcaseRecord` tags the read
 * `services` and `service:<slug>`, which a back-office save expires. Because
 * the route is static, `notFound()` sets a real 404 status
 * (`tests/not-found-status.test.ts`).
 */

interface Props {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams(): { slug: string }[] {
  return BUILT_IN_PROJECT_CONTENT.map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const builtIn = builtInProject(slug);
  const path = `/projects/${slug}`;

  if (builtIn) {
    // The old layouts' metadata, page for page: the share card is a place.
    const shareCard = await sitePhoto(builtIn.photos.shareCard);
    const title = builtIn.meta.title;
    return {
      alternates: canonical(path),
      title,
      description: builtIn.meta.description,
      openGraph: {
        title: `${title} | Kuyash Integrated Farm`,
        description: builtIn.meta.ogDescription,
        url: `${SITE_URL}${path}`,
        siteName: "Kuyash Integrated Farm",
        images: [{ url: shareCard.src, width: 1200, height: 630, alt: shareCard.alt }],
        type: "website",
      },
      twitter: {
        card: "summary_large_image",
        title: `${title} | Kuyash Integrated Farm`,
        description: builtIn.meta.twitterDescription,
      },
    };
  }

  const view = projectView(slug, await projectRecord(slug));
  if (!view) return { title: "Page not found" };
  const description = view.summary || `${view.title}: a project at Kuyash Integrated Farm.`;
  return {
    alternates: canonical(path),
    title: view.title,
    description,
    openGraph: {
      title: `${view.title} | Kuyash Integrated Farm`,
      description,
      url: `${SITE_URL}${path}`,
      siteName: "Kuyash Integrated Farm",
      images: view.heroImage ? [{ url: view.heroImage }] : undefined,
      type: "website",
    },
  };
}

/**
 * The project's record. A built-in project renders without one, so any failure
 * falls back to its own content; for any other slug only a 404 is "none", and
 * a rate limit or outage throws rather than becoming a cached 404 (P8-A-1).
 */
function projectRecord(slug: string) {
  return fetchShowcaseRecord(slug, { builtIn: Boolean(builtInProject(slug)) });
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const view = projectView(slug, await projectRecord(slug));
  if (!view) notFound();
  return <ProjectTemplate view={view} />;
}
