/**
 * Apply to become a distributor (AB-6): the landing from real data, then the
 * form.
 *
 * The form asks for coverage but not for a tier — that is computed by the
 * server on approval — and asks for no bank details at all, which the
 * version this replaced collected into `localStorage`. The tiers' discount
 * multiplier is stored but not applied, so nothing here promises a discount.
 */

import type { Metadata } from "next";

import { BusinessLanding } from "@/components/applications/BusinessLanding";
import { canonical } from "@/lib/canonical";

export const metadata: Metadata = {
  alternates: canonical("/become-distributor"),
  title: "Become a distributor",
  description:
    "Apply to distribute Kuyash Integrated Farm produce in the states you cover. Once verified, you see bulk prices on products that have them.",
};

export default function BecomeDistributorPage() {
  return (
    <main className="min-h-screen bg-white">
      <BusinessLanding
        applicationType="DISTRIBUTOR"
        title="Become a distributor"
        audience="For businesses that buy from the farm to supply shops and markets in one or more states."
      />
    </main>
  );
}
