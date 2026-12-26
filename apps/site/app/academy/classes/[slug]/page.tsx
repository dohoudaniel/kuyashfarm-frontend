/**
 * One class, by slug.
 *
 * Slug-keyed rather than id-keyed: the route used to take a numeric id that
 * matched nothing in the API, so a class added in the admin was unreachable.
 */

import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { fetchClassesPublic, fetchClassPublicOrNull } from "@kuyash/api/academy";
import { canonical } from "@/lib/canonical";
import { StructuredData } from "@/components/StructuredData";
import { classData } from "@/lib/structured-data";
import { farmPicture } from "@/lib/share-card";
import { ClassDetailClient } from "./ClassDetailClient";

interface PageProps {
  params: Promise<{ slug: string }>;
}

/**
 * Classes are read from the API, not from `lib/data/academy.ts`.
 *
 * The prototype rendered this page from a hardcoded array keyed by a numeric
 * id, which meant a class added through the admin was unreachable and the
 * "8 seats left" badge was a string in the source that never moved.
 */
/**
 * Null only when the API says the class does not exist. A rate limit or an
 * outage throws, so Next shows an error it does not cache instead of caching
 * "Class not found" for a class that is open for booking (P8-A-1).
 */
function load(slug: string) {
  return fetchClassPublicOrNull(slug);
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const cls = await load(slug);

  if (!cls) return { title: { absolute: "Class not found — Kuyash Farm Academy" } };

  return {
    title: { absolute: `${cls.title} — Kuyash Farm Academy` },
    description: cls.description,
    alternates: canonical(`/academy/classes/${cls.slug}`),
    openGraph: {
      title: `${cls.title} | Kuyash Farm Academy`,
      description: cls.description,
      images: cls.image ? [{ url: cls.image }] : await farmPicture(),
    },
  };
}

export async function generateStaticParams() {
  // Best-effort: if the API is unreachable at build time the route still works,
  // it just renders on demand instead of being prebuilt.
  try {
    const classes = await fetchClassesPublic();
    return classes.map((cls) => ({ slug: cls.slug }));
  } catch {
    return [];
  }
}

export default async function ClassDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const cls = await load(slug);

  if (!cls) notFound();

  return (
    <>
      <StructuredData data={classData(cls)} />
      <ClassDetailClient cls={cls} />
    </>
  );
}
