import { Metadata } from "next";
import { canonical } from "@/lib/canonical";
import { sitePhoto } from "@kuyash/site-kit/site-photos/fetch";

export async function generateMetadata(): Promise<Metadata> {
  const shareCard = await sitePhoto("contact.share-card");
  return {
    alternates: canonical("/contact"),
    title: "Contact Us",
    description: "Get in touch with Kuyash Integrated Farm. Reach us for partnership opportunities, wholesale enquiries, investor relations, or general questions.",
    openGraph: {
      title: "Contact Us | Kuyash Integrated Farm",
      description: "Get in touch with Kuyash Integrated Farm. We're here to help with any enquiry.",
      images: [
        {
          url: shareCard.src,
          width: 1200,
          height: 630,
          alt: shareCard.alt,
        },
      ],
    },
  };
}

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
