import type { Metadata } from "next";
import { canonical } from "@/lib/canonical";
import { sitePhoto } from "@kuyash/site-kit/site-photos/fetch";

export async function generateMetadata(): Promise<Metadata> {
  const shareCard = await sitePhoto("about.share-card");
  return {
    alternates: canonical("/about"),
    title: "About us",
    description: "Kuyash Integrated Farm grows food in Uke Karu, Nasarawa State, sells it to households and businesses, and teaches farming. Our story, what we do and how to visit.",
    openGraph: {
      title: "About us | Kuyash Integrated Farm",
      description: "Kuyash Integrated Farm grows food in Uke Karu, Nasarawa State, sells it to households and businesses, and teaches farming. Our story, what we do and how to visit.",
      url: "https://kuyashfarm.com/about",
      siteName: "Kuyash Integrated Farm",
      images: [{ url: shareCard.src, width: 1200, height: 630, alt: shareCard.alt }],
      type: "website",
    },
    twitter: { card: "summary_large_image", title: "About us | Kuyash Integrated Farm", description: "Our story, what we do and how to visit the farm in Uke Karu, Nasarawa State." },
  };
}

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
