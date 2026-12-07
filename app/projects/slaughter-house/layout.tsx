import type { Metadata } from "next";

import { ShowcaseLayout } from "@/components/showcase/ShowcaseLayout";
import { canonical } from "@/lib/canonical";
import { sitePhoto } from "@/lib/api/site-photos";

export async function generateMetadata(): Promise<Metadata> {
  const shareCard = await sitePhoto("projects.slaughter-house.share-card");
  return {
    alternates: canonical("/projects/slaughter-house"),
    title: "Slaughterhouse & Meat Processing",
    description: "Kuyash Integrated Farm is developing a modern slaughterhouse and meat processing facility to deliver safe, hygienic and reliable meat supply across Nigeria.",
    openGraph: {
      title: "Slaughterhouse & Meat Processing | Kuyash Projects",
      description: "A modern meat processing facility ensuring safe, hygienic and reliable supply — from our farms to your table.",
      url: "https://kuyashfarm.com/projects/slaughter-house",
      siteName: "Kuyash Integrated Farm",
      images: [{ url: shareCard.src, width: 1200, height: 630, alt: shareCard.alt }],
      type: "website",
    },
    twitter: { card: "summary_large_image", title: "Slaughterhouse & Meat Processing | Kuyash Projects", description: "Modern meat processing facility — from farm to market." },
  };
}

// The page's published record, if any, for the client page below (CMS-7).
export default function Layout({ children }: { children: React.ReactNode }) {
  return <ShowcaseLayout slug="slaughter-house">{children}</ShowcaseLayout>;
}
