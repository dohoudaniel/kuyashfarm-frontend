import type { Metadata } from "next";

import { ShowcaseLayout } from "@/components/showcase/ShowcaseLayout";
import { canonical } from "@/lib/canonical";

export const metadata: Metadata = {
  alternates: canonical("/services/poultry"),
  title: "Poultry Farming",
  description: "Kuyash raises healthy chickens and poultry using modern, hygienic farming practices to supply fresh, quality poultry products across Nigeria.",
  openGraph: {
    title: "Poultry Farming | Kuyash Integrated Farm",
    description: "Fresh, quality poultry products from Kuyash Integrated Farm, Nasarawa State, Nigeria.",
    url: "https://kuyashfarm.com/services/poultry",
    siteName: "Kuyash Integrated Farm",
    type: "website",
  },
  twitter: { card: "summary_large_image", title: "Poultry Farming | Kuyash Integrated Farm", description: "Quality poultry products from Kuyash Farm." },
};

// The page's published record, if any, for the client page below (CMS-7).
export default function Layout({ children }: { children: React.ReactNode }) {
  return <ShowcaseLayout slug="poultry">{children}</ShowcaseLayout>;
}
