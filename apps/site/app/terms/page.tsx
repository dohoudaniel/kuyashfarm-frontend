import type { Metadata } from "next";

import { LegalPage, LegalSection } from "@/components/legal/LegalPage";
import { storeConfig } from "@kuyash/api/store-config";
import { SITE_CONFIG } from "@/lib/constants";
import { registrationLabel } from "@/lib/registration";
import { canonical } from "@/lib/canonical";

export const metadata: Metadata = {
  alternates: canonical("/terms"),
  title: "Terms & Conditions",
  description:
    "The terms you agree to when ordering from Kuyash Integrated Farm or booking an academy class.",
};

/**
 * Describes the rules the software already enforces, so the page and the
 * system cannot drift apart. Each clause is checkable:
 *
 *  * server-side pricing is `catalog.services.price_for`
 *  * "an order is an offer until we confirm it" is the PENDING -> CONFIRMED
 *    transition in `orders.services`
 *  * stock reservation is the `StockMovement` reserve-then-commit ledger
 *  * trade pricing on approval only is `applications.services.approve`
 *  * seats held without payment is `RegistrationStatus.PENDING_PAYMENT`
 *
 * The registration number comes from the store settings and the section
 * naming it appears only once the owner has entered it. It states the fact;
 * how the terms name the contracting party is for the owner's lawyer.
 */
export default async function TermsPage() {
  const registration = registrationLabel((await storeConfig())?.registration_number);
  return (
    <LegalPage title="Terms &amp; Conditions" updated="23 December 2026">
      {registration && (
        <LegalSection heading="Who we are">
          <p>
            {SITE_CONFIG.legalName}, registration number {registration}.
          </p>
        </LegalSection>
      )}

      <LegalSection heading="Ordering">
        <p>
          Placing an order is an offer to buy. The order is not accepted until we confirm it, which
          happens when your payment is confirmed or, for cash on delivery, when we accept the order
          for despatch. Until then we may decline it — for example if an item is no longer
          available.
        </p>
        <p>
          When you place an order we hold the stock for you immediately, before payment. If you do
          not complete payment, that hold is released after a short period and the items return to
          general sale.
        </p>
      </LegalSection>

      <LegalSection heading="Prices">
        <p>
          All prices are in Nigerian Naira and are set by us at the time you order. The price you
          pay is calculated on our server when you check out, not in your browser — so the total
          shown at checkout is the total charged.
        </p>
        <p>
          Wholesale and distributor pricing applies only to accounts we have approved for it.
          Submitting an application does not entitle you to trade prices; approval does.
        </p>
      </LegalSection>

      <LegalSection heading="Delivery">
        <p>
          We deliver with our own fleet. Delivery charges are shown before you pay and depend on
          the delivery state and the order value. We will give you a delivery window rather than a
          guaranteed time.
        </p>
        <p>
          Please check produce on delivery. If something is damaged or wrong, tell us within 24
          hours and we will replace or refund it.
        </p>
      </LegalSection>

      <LegalSection heading="Fresh produce and returns">
        <p>
          Perishable goods cannot be returned once accepted in good condition, which is normal for
          fresh food. This does not affect your right to a refund for goods that arrive damaged,
          spoiled, or not as described.
        </p>
        <p>
          Refunds are returned to the payment method used. Where a refund is agreed for goods that
          were not returned to us — spoiled produce, for instance — we do not ask you to send them
          back.
        </p>
      </LegalSection>

      <LegalSection heading="Academy bookings">
        <p>
          Booking a class holds a seat for you. Some classes are free and confirm immediately;
          paid classes hold your seat pending payment. Pay online within an hour of booking to keep
          it. If you have an account with a verified email, you may pay on arrival instead.
        </p>
        <p>
          If you cancel a paid booking at least 48 hours before the class starts, we refund it in
          full. After that it is not refunded.
        </p>
        <p>
          If we cancel or reschedule a class we will tell you and refund in full if you cannot make
          the new date.
        </p>
      </LegalSection>

      <LegalSection heading="Your account">
        <p>
          Keep your password to yourself and tell us if you think somebody else has it. You are
          responsible for what happens under your account. We may suspend an account being used
          fraudulently.
        </p>
      </LegalSection>

      <LegalSection heading="Changes">
        <p>
          We may change these terms. The terms that apply to your order are the ones published when
          you placed it, and the date at the top of this page tells you when it last changed.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
