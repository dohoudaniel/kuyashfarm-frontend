import { Metadata } from "next";

import { ShowcaseLayout } from "@/components/showcase/ShowcaseLayout";
import { canonical } from "@/lib/canonical";

export const metadata: Metadata = {
  alternates: canonical("/services/groundnut-oil-production"),
  title: "Groundnut Oil Production",
  description: "From farm to bottle, Kuyash Integrated Farm processes the finest groundnuts into pure, high-quality oil — naturally rich, nutritious, and trusted by families and businesses.",
  openGraph: {
    title: "Premium Groundnut Oil Production | Kuyash Integrated Farm",
    description: "Pure, natural, nutritious groundnut oil. Cold-pressed and carefully processed from trusted local farms.",
    images: [
      {
        url: "/images/stock/unsplash-1474979266404-7eaacbcd87c5.webp",
        width: 1200,
        height: 630,
        alt: "Kuyash Groundnut Oil Production",
      },
    ],
  },
};

// The page's published record, if any, for the client page below (CMS-7).
export default function Layout({ children }: { children: React.ReactNode }) {
  return <ShowcaseLayout slug="groundnut-oil-production">{children}</ShowcaseLayout>;
}
