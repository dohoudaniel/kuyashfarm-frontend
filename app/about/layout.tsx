import type { Metadata } from "next";
import { canonical } from "@/lib/canonical";
import { sitePhoto } from "@/lib/api/site-photos";

export async function generateMetadata(): Promise<Metadata> {
  const shareCard = await sitePhoto("about.share-card");
  return {
    alternates: canonical("/about"),
    title: "About Us",
    description: "Learn about Kuyash Integrated Farm Ltd — our story, mission, vision and commitment to sustainable agriculture in Nasarawa State, Nigeria.",
    openGraph: {
      title: "About Us | Kuyash Integrated Farm",
      description: "Learn about Kuyash Integrated Farm Ltd — our story, mission, vision and commitment to sustainable agriculture in Nasarawa State, Nigeria.",
      url: "https://kuyashfarm.com/about",
      siteName: "Kuyash Integrated Farm",
      images: [{ url: shareCard.src, width: 1200, height: 630, alt: shareCard.alt }],
      type: "website",
    },
    twitter: { card: "summary_large_image", title: "About Us | Kuyash Integrated Farm", description: "Our story, mission and commitment to sustainable agriculture in Nigeria." },
  };
}

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
