"use client";

/**
 * Hands a page's published record (or null) from its server layout to the
 * client page below it (Phase 6, CMS-7). The service and project pages are
 * Client Components; their `layout.tsx` fetches on the server and wraps them.
 */

import { createContext, useContext } from "react";

import type { ShowcaseRecord } from "@/lib/api/showcase";

const ShowcaseContext = createContext<ShowcaseRecord | null>(null);

export function ShowcaseProvider({
  record,
  children,
}: {
  record: ShowcaseRecord | null;
  children: React.ReactNode;
}) {
  return <ShowcaseContext.Provider value={record}>{children}</ShowcaseContext.Provider>;
}

/** The page's published record, or null to show the built-in content. */
export function useShowcaseRecord(): ShowcaseRecord | null {
  return useContext(ShowcaseContext);
}
