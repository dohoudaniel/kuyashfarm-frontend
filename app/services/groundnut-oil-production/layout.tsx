import { Metadata } from "next";

import { ShowcaseLayout } from "@/components/showcase/ShowcaseLayout";
import { sitePhoto } from "@/lib/api/site-photos";
import { canonical } from "@/lib/canonical";

export async function generateMetadata(): Promise<Metadata> {
  const card = await sitePhoto("services.groundnut-oil.share-card");
  return {
    alternates: canonical("/services/groundnut-oil-production"),
    title: "Groundnut Oil Production",
    description: "From farm to bottle, Kuyash Integrated Farm processes the finest groundnuts into pure, high-quality oil — naturally rich, nutritious, and trusted by families and businesses.",
    openGraph: {
      title: "Premium Groundnut Oil Production | Kuyash Integrated Farm",
      description: "Pure, natural, nutritious groundnut oil. Cold-pressed and carefully processed from trusted local farms.",
      images: [
        {
          url: card.src,
          width: 1200,
          height: 630,
          alt: card.alt,
        },
      ],
    },
  };
}

// The page's published record, if any, for the client page below (CMS-7).
export default function Layout({ children }: { children: React.ReactNode }) {
  return <ShowcaseLayout slug="groundnut-oil-production">{children}</ShowcaseLayout>;
}
