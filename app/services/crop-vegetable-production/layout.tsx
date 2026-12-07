import type { Metadata } from "next";

import { ShowcaseLayout } from "@/components/showcase/ShowcaseLayout";
import { canonical } from "@/lib/canonical";

export const metadata: Metadata = {
  alternates: canonical("/services/crop-vegetable-production"),
  title: "Crop Production",
  description: "Kuyash grows a wide range of crops and vegetables using modern, sustainable farming practices in Nasarawa State, Nigeria.",
  openGraph: {
    title: "Crop Production | Kuyash Integrated Farm",
    description: "Fresh, sustainably grown crops and vegetables from Kuyash Integrated Farm.",
    url: "https://kuyashfarm.com/services/crop-vegetable-production",
    siteName: "Kuyash Integrated Farm",
    type: "website",
  },
  twitter: { card: "summary_large_image", title: "Crop Production | Kuyash Integrated Farm", description: "Sustainably grown crops and vegetables from Kuyash Farm." },
};

// The page's published record, if any, for the client page below (CMS-7).
export default function Layout({ children }: { children: React.ReactNode }) {
  return <ShowcaseLayout slug="crop-vegetable-production">{children}</ShowcaseLayout>;
}
