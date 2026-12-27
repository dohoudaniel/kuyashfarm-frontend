/**
 * A printable receipt for one order (F6).
 *
 * Owner decision (2026-12-06): an HTML page the browser prints or saves as
 * PDF; no server-generated PDF. Same access as the order page: the signed-in
 * owner, or a guest holding the email the order was placed with.
 */

import type { Metadata } from "next";
import ReceiptClient from "./ReceiptClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}): Promise<Metadata> {
  const { orderNumber } = await params;
  return { title: `Receipt for ${orderNumber}`, robots: { index: false, follow: false } };
}

export default async function ReceiptPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = await params;
  return <ReceiptClient orderNumber={orderNumber} />;
}
