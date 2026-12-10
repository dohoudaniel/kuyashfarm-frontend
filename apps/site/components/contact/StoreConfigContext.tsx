"use client";

/**
 * Hands the store settings from the root layout to any Client Component
 * below it (D-07).
 *
 * The root layout already fetches `/config/` on the server for the footer.
 * The service and project pages are Client Components and need the same
 * contact details; reading them from here costs no extra request and keeps
 * one source for every phone number and email address on the site.
 *
 * Null when the API is unreachable: pages then show no contact line rather
 * than a stale one.
 */

import { createContext, useContext } from "react";

import type { StoreConfig } from "@kuyash/api/types";

const StoreConfigContext = createContext<StoreConfig | null>(null);

export function StoreConfigProvider({
  config,
  children,
}: {
  config: StoreConfig | null;
  children: React.ReactNode;
}) {
  return <StoreConfigContext.Provider value={config}>{children}</StoreConfigContext.Provider>;
}

/** The store settings, or null when they could not be loaded. */
export function useStoreConfig(): StoreConfig | null {
  return useContext(StoreConfigContext);
}
