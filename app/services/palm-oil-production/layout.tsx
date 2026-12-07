import type { Metadata } from "next";

import { ShowcaseLayout } from "@/components/showcase/ShowcaseLayout";
import { canonical } from "@/lib/canonical";

export const metadata: Metadata = {
  alternates: canonical("/services/palm-oil-production"),
  title: "Palm Oil Production",
  description: "Processing fresh palm fruit into high-quality crude palm oil for food and industry.",
  openGraph: {
    title: "Palm Oil Production | Kuyash Integrated Farm",
    description: "Processing fresh palm fruit into high-quality crude palm oil for food and industry.",
    url: "https://kuyashfarm.com/services/palm-oil-production",
    siteName: "Kuyash Integrated Farm",
    type: "website",
  },
  twitter: { card: "summary_large_image", title: "Palm Oil Production | Kuyash Integrated Farm", description: "Processing fresh palm fruit into high-quality crude palm oil for food and industry." },
};

// The page's published record, if any, for the client page below (CMS-7).
export default function Layout({ children }: { children: React.ReactNode }) {
  return <ShowcaseLayout slug="palm-oil-production">{children}</ShowcaseLayout>;
}
