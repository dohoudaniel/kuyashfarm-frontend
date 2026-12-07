import type { Metadata } from "next";

import { ShowcaseLayout } from "@/components/showcase/ShowcaseLayout";
import { canonical } from "@/lib/canonical";
import { sitePhoto } from "@/lib/api/site-photos";

export async function generateMetadata(): Promise<Metadata> {
  const shareCard = await sitePhoto("projects.soap-tissue.share-card");
  return {
    alternates: canonical("/projects/soap-tissue-factory"),
    title: "Soap & Tissue Factory",
    description: "Kuyash produces high-quality soaps and tissue products using modern technology, natural ingredients and sustainable practices for homes and businesses across Nigeria.",
    openGraph: {
      title: "Soap & Tissue Factory | Kuyash Projects",
      description: "Clean living for a healthier tomorrow — quality soaps and tissue products made in Nigeria.",
      url: "https://kuyashfarm.com/projects/soap-tissue-factory",
      siteName: "Kuyash Integrated Farm",
      images: [{ url: shareCard.src, width: 1200, height: 630, alt: shareCard.alt }],
      type: "website",
    },
    twitter: { card: "summary_large_image", title: "Soap & Tissue Factory | Kuyash Projects", description: "Quality soaps and tissue products made locally in Nigeria." },
  };
}

// The page's published record, if any, for the client page below (CMS-7).
export default function Layout({ children }: { children: React.ReactNode }) {
  return <ShowcaseLayout slug="soap-tissue-factory">{children}</ShowcaseLayout>;
}
