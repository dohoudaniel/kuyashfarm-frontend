/**
 * The server half of a service or project page (Phase 6, CMS-7): fetches the
 * page's published record (tagged, so a back-office save shows at once) and
 * provides it to the client page. No record, or the API down, means null and
 * the page's built-in content.
 */

import { fetchShowcaseRecord } from "@/lib/api/showcase";
import { ShowcaseProvider } from "./ShowcaseContext";

export async function ShowcaseLayout({
  slug,
  children,
}: {
  slug: string;
  children: React.ReactNode;
}) {
  const record = await fetchShowcaseRecord(slug);
  return <ShowcaseProvider record={record}>{children}</ShowcaseProvider>;
}
