import type { Metadata } from "next";

import { ShowcaseLayout } from "@/components/showcase/ShowcaseLayout";
import { canonical } from "@/lib/canonical";
import { sitePhoto } from "@/lib/api/site-photos";

export async function generateMetadata(): Promise<Metadata> {
  const shareCard = await sitePhoto("projects.palm-oil-refinery.share-card");
  return {
    alternates: canonical("/projects/palm-oil-refinery"),
    title: "Palm Oil Refinery",
    description: "Kuyash is developing a palm oil refinery to process and add value to palm produce, strengthening local supply chains across Nigeria.",
    openGraph: {
      title: "Palm Oil Refinery | Kuyash Projects",
      description: "Developing local palm oil processing capacity to turn palm produce into dependable, value-added products for Nigerian markets.",
      url: "https://kuyashfarm.com/projects/palm-oil-refinery",
      siteName: "Kuyash Integrated Farm",
      images: [{ url: shareCard.src, width: 1200, height: 630, alt: shareCard.alt }],
      type: "website",
    },
    twitter: { card: "summary_large_image", title: "Palm Oil Refinery | Kuyash Projects", description: "Developing local palm oil processing capacity in Nigeria." },
  };
}

// The page's published record, if any, for the client page below (CMS-7).
export default function Layout({ children }: { children: React.ReactNode }) {
  return <ShowcaseLayout slug="palm-oil-refinery">{children}</ShowcaseLayout>;
}
