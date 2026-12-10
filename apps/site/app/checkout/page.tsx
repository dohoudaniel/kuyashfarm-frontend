/**
 * Route entry point. A Server Component: it owns `metadata` and any data
 * fetching, and hands interactivity to the sibling client component.
 *
 * Totals come from the server quote; this page never adds a cart up. Where
 * and when the farm delivers (SH-2) is fetched here, on the server, so the
 * customer sees it before the form; null when the API cannot say.
 */

import type { Metadata } from "next";

import { fetchDelivery } from "@kuyash/api/delivery";

import CheckoutClient from "./CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Complete your order from Kuyash Integrated Farm.",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  const delivery = await fetchDelivery();
  return <CheckoutClient delivery={delivery} />;
}
