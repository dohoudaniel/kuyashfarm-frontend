import type { Metadata } from "next";

import { ShowcaseLayout } from "@/components/showcase/ShowcaseLayout";
import { sitePhoto } from "@/lib/api/site-photos";
import { canonical } from "@/lib/canonical";

export async function generateMetadata(): Promise<Metadata> {
  const card = await sitePhoto("services.livestock.share-card");
  return {
    alternates: canonical("/services/livestock"),
    title: "Livestock",
    description: "Raising healthy cattle, sheep and goats with modern animal husbandry practices.",
    openGraph: {
      title: "Livestock | Kuyash Integrated Farm",
      description: "Raising healthy cattle, sheep and goats with modern animal husbandry practices.",
      url: "https://kuyashfarm.com/services/livestock",
      siteName: "Kuyash Integrated Farm",
      images: [{ url: card.src, width: 1920, height: 1280, alt: card.alt }],
      type: "website",
    },
    twitter: { card: "summary_large_image", title: "Livestock | Kuyash Integrated Farm", description: "Raising healthy cattle, sheep and goats with modern animal husbandry practices." },
  };
}

// The page's published record, if any, for the client page below (CMS-7).
export default function Layout({ children }: { children: React.ReactNode }) {
  return <ShowcaseLayout slug="livestock">{children}</ShowcaseLayout>;
}
