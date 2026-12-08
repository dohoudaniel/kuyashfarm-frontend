import type { Metadata } from "next";

import { ShowcaseLayout } from "@/components/showcase/ShowcaseLayout";
import { canonical } from "@/lib/canonical";
import { sitePhoto } from "@/lib/api/site-photos";

export async function generateMetadata(): Promise<Metadata> {
  const shareCard = await sitePhoto("projects.water-factory.share-card");
  return {
    alternates: canonical("/projects/water-factory"),
    title: "Water Factory",
    description: "Kuyash is developing a modern water refinery to produce high-quality, safe and refreshing drinking water for homes, businesses and communities across Nigeria.",
    openGraph: {
      title: "Water Factory | Kuyash Projects",
      description: "Pure, safe and refreshing drinking water — produced locally for Nigerian homes, businesses and communities.",
      url: "https://kuyashfarm.com/projects/water-factory",
      siteName: "Kuyash Integrated Farm",
      images: [{ url: shareCard.src, width: 1200, height: 630, alt: shareCard.alt }],
      type: "website",
    },
    twitter: { card: "summary_large_image", title: "Water Factory | Kuyash Projects", description: "Pure, safe drinking water produced locally for Nigerian communities." },
  };
}

// The page's published record, if any, for the client page below (CMS-7).
export default function Layout({ children }: { children: React.ReactNode }) {
  return <ShowcaseLayout slug="water-factory">{children}</ShowcaseLayout>;
}
