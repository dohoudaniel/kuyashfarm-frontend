import type { Metadata } from "next";

import { ShowcaseLayout } from "@/components/showcase/ShowcaseLayout";
import { canonical } from "@/lib/canonical";

export const metadata: Metadata = {
  alternates: canonical("/services/fish-farming"),
  title: "Fish Farming",
  description: "Sustainable aquaculture producing fresh tilapia, catfish and more year-round.",
  openGraph: {
    title: "Fish Farming | Kuyash Integrated Farm",
    description: "Sustainable aquaculture producing fresh tilapia, catfish and more year-round.",
    url: "https://kuyashfarm.com/services/fish-farming",
    siteName: "Kuyash Integrated Farm",
    type: "website",
  },
  twitter: { card: "summary_large_image", title: "Fish Farming | Kuyash Integrated Farm", description: "Sustainable aquaculture producing fresh tilapia, catfish and more year-round." },
};

// The page's published record, if any, for the client page below (CMS-7).
export default function Layout({ children }: { children: React.ReactNode }) {
  return <ShowcaseLayout slug="fish-farming">{children}</ShowcaseLayout>;
}
