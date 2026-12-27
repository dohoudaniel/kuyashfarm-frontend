import type { Metadata } from "next";

/** No title here: a plain one would take "| Kuyash Farms" away from the pages inside. */
export const metadata: Metadata = {
  description: "View and track your Kuyash orders.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
