/**
 * Apply for wholesale pricing (AB-6): the landing from real data, then the
 * form.
 *
 * Requires an account: approval writes `account_type` to a user row, and an
 * anonymous application has nobody to approve.
 */

import type { Metadata } from "next";

import { BusinessLanding } from "@/components/applications/BusinessLanding";
import { canonical } from "@/lib/canonical";

export const metadata: Metadata = {
  alternates: canonical("/become-wholesaler"),
  title: "Apply for wholesale pricing",
  description:
    "Buy from Kuyash Integrated Farm in bulk. Apply with your business details; once verified, you see bulk prices on products that have them.",
};

export default function BecomeWholesalerPage() {
  return (
    <main className="min-h-screen bg-white">
      <BusinessLanding
        applicationType="WHOLESALE"
        title="Apply for wholesale pricing"
        audience="For shops, restaurants, hotels and caterers that buy from the farm in bulk."
      />
    </main>
  );
}
