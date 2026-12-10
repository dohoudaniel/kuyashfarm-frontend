import type { Metadata } from "next";

import SystemClient from "./SystemClient";

export const metadata: Metadata = {
  title: "System",
  robots: { index: false, follow: false },
};

export default function AdminSystemPage() {
  return <SystemClient />;
}
