import { sitePhoto } from "@kuyash/site-kit/site-photos/fetch";

/**
 * The farm's own picture, for a shared link to a page that has none (A4
 * FSEC-10). A page that sets any `openGraph` of its own replaces the site's
 * whole card, picture included, so it has to name one.
 */
export async function farmPicture(): Promise<{ url: string; alt: string }[]> {
  const card = await sitePhoto("site.share-card");
  return [{ url: card.src, alt: card.alt }];
}
