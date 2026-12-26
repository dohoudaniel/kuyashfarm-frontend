/**
 * Every division's page, `/services/<slug>` (Phase 7 step 4, SP-3).
 *
 * One route replaces the seven page folders. A slug is served when it is
 * built in (`lib/data/services-builtin.ts`) or has a published service
 * record; anything else is a 404. Each built-in slug has a design of its own
 * and a new one uses the shared template (`ServicePage`). The built-in slugs
 * are pre-rendered; a
 * record published under a new slug renders on its first request and is then
 * cached on the `services` tags like the rest (`fetchShowcaseRecord`), so a
 * back-office save expires it.
 *
 * `generateStaticParams` also makes an unknown slug render completely before
 * anything is sent, so `notFound()` sets a real 404 status rather than a soft
 * one (see `tests/not-found-status.test.ts`).
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ServicePage } from "@kuyash/site-kit/showcase/service/ServicePage";
import { serviceRecord, loadService } from "@/components/showcase/service/load";
import { sitePhoto } from "@kuyash/site-kit/site-photos/fetch";
import { canonical } from "@/lib/canonical";
import { farmPicture } from "@/lib/share-card";
import { BUILT_IN_SERVICE_PAGES, builtInService } from "@kuyash/site-kit/data/services-builtin";

interface PageProps {
  params: Promise<{ slug: string }>;
}

const SITE_NAME = "Kuyash Integrated Farm";

export function generateStaticParams(): { slug: string }[] {
  return BUILT_IN_SERVICE_PAGES.map((page) => ({ slug: page.slug }));
}

/**
 * The same title, description, canonical and share image each page had as
 * its own folder. A record with a new slug takes its title and summary, and
 * its hero picture as the share image.
 */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const path = `/services/${slug}`;
  const builtIn = builtInService(slug);

  if (builtIn) {
    const { meta } = builtIn;
    const card = meta.shareCard ? await sitePhoto(meta.shareCard.place) : null;
    const shareTitle = `${meta.title} | ${SITE_NAME}`;
    return {
      alternates: canonical(path),
      title: meta.title,
      description: meta.description,
      openGraph: {
        title: shareTitle,
        description: meta.ogDescription,
        url: `https://kuyashfarm.com${path}`,
        siteName: SITE_NAME,
        type: "website",
        images:
          card && meta.shareCard
            ? [{ url: card.src, width: meta.shareCard.width, height: meta.shareCard.height, alt: card.alt }]
            : await farmPicture(),
      },
      twitter: { card: "summary_large_image", title: shareTitle, description: meta.twitterDescription },
    };
  }

  const record = await serviceRecord(slug);
  if (!record) return { title: "Page not found" };
  const shareTitle = `${record.title} | ${SITE_NAME}`;
  return {
    alternates: canonical(path),
    title: record.title,
    description: record.summary,
    openGraph: {
      title: shareTitle,
      description: record.summary,
      url: `https://kuyashfarm.com${path}`,
      siteName: SITE_NAME,
      type: "website",
      images: record.hero_image ? [record.hero_image] : await farmPicture(),
    },
    twitter: { card: "summary_large_image", title: shareTitle, description: record.summary },
  };
}

export default async function Page({ params }: PageProps) {
  const { slug } = await params;
  const loaded = await loadService(slug);
  if (!loaded) notFound();
  return <ServicePage record={loaded.record} view={loaded.view} products={loaded.products} />;
}
