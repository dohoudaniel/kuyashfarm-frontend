"use client";

/**
 * Hands the chosen site photographs from the root layout to every Client
 * Component (CMS-8), like `StoreConfigProvider`: one fetch, no extra request.
 */

import { createContext, useContext } from "react";

import { resolvePhoto } from "@/lib/site-photos/registry";
import type { ChosenPhotos, ResolvedPhoto } from "@/lib/site-photos/types";

const SitePhotosContext = createContext<ChosenPhotos>({});

export function SitePhotosProvider({
  photos,
  children,
}: {
  photos: ChosenPhotos;
  children: React.ReactNode;
}) {
  return <SitePhotosContext.Provider value={photos}>{children}</SitePhotosContext.Provider>;
}

/** What one place shows: the chosen photograph or its built-in file. */
export function useSitePhoto(key: string): ResolvedPhoto {
  return resolvePhoto(useContext(SitePhotosContext), key);
}

/** For lists: resolve any number of places with one hook call. */
export function useSitePhotos(): (key: string) => ResolvedPhoto {
  const chosen = useContext(SitePhotosContext);
  return (key: string) => resolvePhoto(chosen, key);
}
