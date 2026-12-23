/**
 * A booking receipt.
 *
 * The backend emails this URL. A guest arriving days later on another device
 * is asked for the email the booking was made with, because references are
 * guessable.
 */

import type { Metadata } from "next";

import RegistrationClient from "./RegistrationClient";

export const metadata: Metadata = {
  title: { absolute: "Your booking — Kuyash Farm Academy" },
  robots: { index: false, follow: false },
};

export default async function RegistrationPage({
  params,
  searchParams,
}: {
  params: Promise<{ reference: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { reference } = await params;
  // Paystack adds the payment's reference when it sends the customer back.
  const query = await searchParams;
  const paid = query.reference ?? query.trxref;
  return (
    <RegistrationClient reference={reference} paymentReference={typeof paid === "string" ? paid : undefined} />
  );
}
