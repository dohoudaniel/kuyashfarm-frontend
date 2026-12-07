import type { Metadata } from "next";
import { canonical } from "@/lib/canonical";

export const metadata: Metadata = {
  alternates: canonical("/register"),
  title: "Create Account",
  description: "Create a Kuyash account to shop for farm-fresh products, track your orders and access the Kuyash Academy.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
