import { Metadata } from "next";
import { canonical } from "@/lib/canonical";

export const metadata: Metadata = {
  alternates: canonical("/contact"),
  title: "Contact Us",
  description: "Get in touch with Kuyash Integrated Farm. Reach us for partnership opportunities, wholesale enquiries, investor relations, or general questions.",
  openGraph: {
    title: "Contact Us | Kuyash Integrated Farm",
    description: "Get in touch with Kuyash Integrated Farm. We're here to help with any enquiry.",
    images: [
      {
        url: "/images/stock/wheat-field-sunset.webp",
        width: 1200,
        height: 630,
        alt: "Kuyash Integrated Farm — golden hour fields",
      },
    ],
  },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
