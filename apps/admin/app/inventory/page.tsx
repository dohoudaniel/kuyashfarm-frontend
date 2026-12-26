import type { Metadata } from "next";

import InventoryClient from "@kuyash/backoffice/inventory/InventoryClient";

export const metadata: Metadata = { title: "Inventory" };

export default function AdminInventoryPage() {
  return <InventoryClient />;
}
