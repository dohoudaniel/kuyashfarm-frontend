import type { Metadata } from "next";

import { ShowcaseLayout } from "@/components/showcase/ShowcaseLayout";
import { canonical } from "@/lib/canonical";

// The page is a client component, so its title and description live here, as
// on the other service pages. Wording taken from the page's own copy.
export const metadata: Metadata = {
  alternates: canonical("/services/paper-crate-manufacturing"),
  title: "Paper Crate Manufacturing",
  description:
    "Kuyash Paper Crate Manufacturing turns waste paper into paper crates that keep eggs safe, fresh and well-presented.",
  openGraph: {
    title: "Paper Crate Manufacturing | Kuyash Integrated Farm",
    description: "Egg crates made from waste paper by Kuyash Integrated Farm, Nasarawa State, Nigeria.",
    url: "https://kuyashfarm.com/services/paper-crate-manufacturing",
    siteName: "Kuyash Integrated Farm",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Paper Crate Manufacturing | Kuyash Integrated Farm",
    description: "Egg crates made from waste paper by Kuyash Farm.",
  },
};

// The page's published record, if any, for the client page below (CMS-7).
export default function Layout({ children }: { children: React.ReactNode }) {
  return <ShowcaseLayout slug="paper-crate-manufacturing">{children}</ShowcaseLayout>;
}
