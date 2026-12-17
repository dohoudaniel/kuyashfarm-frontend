/**
 * Root layout.
 *
 * Mounts the font variables and `ClientProviders` exactly once. Every other
 * route renders inside this, so a provider added anywhere else would be a
 * second, competing instance.
 */

import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "@kuyash/theme/globals.css";
import { SiteChrome } from "@/components/layout/SiteChrome";
import { apiReachable } from "@kuyash/api/client";
import { storeConfig } from "@kuyash/api/store-config";
import { StoreConfigProvider } from "@kuyash/site-kit/contact/StoreConfigContext";
import { fetchShowcaseList } from "@kuyash/api/showcase";
import { fetchSitePhotos, sitePhoto } from "@kuyash/site-kit/site-photos/fetch";
import { SitePhotosProvider } from "@kuyash/site-kit/site-photos/SitePhotosContext";
import { ClientProviders } from "@/components/providers/ClientProviders";
import { SITE_URL, robotsMetadata } from "@/lib/site";

/**
 * Display face.
 *
 * **Playfair Display, by instruction.** An earlier pass had swapped this for
 * Fraunces, on the reasoning that Playfair is the default "premium" pairing on
 * generated landing pages and reads as a fashion house rather than a farm.
 * That was a judgement call, and it has been overruled by the brand owner —
 * which is the right way round: the typeface is theirs to choose.
 *
 * The *other* half of that earlier work stays, because it was not about which
 * face to use. Playfair was previously set at every size with default
 * tracking, and a display serif needs negative letter-spacing as it grows or
 * the words look loose and the lines rag. The `.display-*` scale below still
 * applies tracking by size, so this returns to Playfair without returning to
 * the loose headings it had the first time.
 *
 * Variable across 400-900, so weight is a choice at every size rather than two
 * separate downloads.
 */
const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

/**
 * Where absolute URLs in metadata resolve from.
 *
 * Without `metadataBase`, every Open Graph image URL is relative — and a
 * relative image is no image at all to Facebook, WhatsApp or Twitter, which
 * fetch it from their own servers with no idea what your origin is. Next warns
 * about this at build time in a line nobody reads.
 */

const BASE_METADATA: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    // DESIGN's name and wording (ejirocastro/kuyashfarm). Page titles become
    // "Shop | Kuyash Integrated Farm" without every page repeating the suffix.
    default: "Kuyash Integrated Farm",
    template: "%s | Kuyash Integrated Farm",
  },
  description:
    "Kuyash Integrated Farm Ltd — growing crops, raising livestock, processing palm oil and building a sustainable agricultural future in Nasarawa State, Nigeria.",
  applicationName: "Kuyash Integrated Farm",
  keywords: [
    "Nigerian farm produce",
    "fresh vegetables Lagos",
    "wholesale produce Nigeria",
    "agricultural training Nigeria",
    "farm to table Nigeria",
  ],
  authors: [{ name: "Kuyash Integrated Farm" }],

  /**
   * The share card.
   *
   * There was none. Pasting a link into WhatsApp — which is how most commerce
   * in Nigeria actually spreads — rendered a bare grey URL, and a bare URL
   * from an unknown domain is a link people do not tap. This is the cheapest
   * credibility the site can buy.
   */
  openGraph: {
    type: "website",
    locale: "en_NG",
    url: SITE_URL,
    siteName: "Kuyash Integrated Farm",
    title: "Kuyash Integrated Farm",
    description:
      "Sustainable agriculture, food production and rural development from Nasarawa State, Nigeria.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Kuyash Integrated Farm",
    description:
      "Sustainable agriculture, food production and rural development from Nasarawa State, Nigeria.",
  },

  manifest: "/manifest.webmanifest",

  // Indexable on production only; staging and every other build say noindex.
  robots: robotsMetadata(),
};

/** The share card is a place staff can change (CMS-8, `site.share-card`). */
export async function generateMetadata(): Promise<Metadata> {
  const card = await sitePhoto("site.share-card");
  return {
    ...BASE_METADATA,
    openGraph: { ...BASE_METADATA.openGraph, images: [{ url: card.src, alt: card.alt }] },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Both on the server, in parallel. `storeConfig` degrades to null when the
  // API is unreachable, so a null config is *almost* the same signal — but not
  // quite: a deployment could have no SiteSetting row at all, which is a
  // healthy API returning nothing. Asking /health/ separately keeps "the API
  // is down" distinct from "there is no configuration yet", and only the first
  // deserves a banner.
  const [config, reachable, showcase, photos] = await Promise.all([
    storeConfig(),
    apiReachable(),
    fetchShowcaseList(),
    fetchSitePhotos(),
  ]);

  return (
    // `data-scroll-behavior="smooth"` tells the router that the smooth
    // scrolling declared in `globals.css` is deliberate, so it can suppress it
    // during a route change. Without it a navigation *animates* the jump to
    // the top of the new page — on a long page that is a visible scroll
    // through content the visitor never asked to see, reading as the page
    // loading twice. In-page anchors keep their smooth scroll, which is the
    // part that was wanted.
    <html lang="en" data-scroll-behavior="smooth">
      {/* Browser extensions such as Grammarly add attributes to the body element
          before React takes over. This ignores attribute differences on this
          one element only; mismatches below it are still reported. */}
      <body
        className={`${playfair.variable} ${inter.variable} antialiased`}
        suppressHydrationWarning
      >
        {/* The store settings for every Client Component below, so the
            service and project pages show the same contact details as the
            footer, from the same request (D-07). */}
        <StoreConfigProvider config={config}>
          {/* The photographs staff chose for each place (CMS-8), same pattern. */}
          <SitePhotosProvider photos={photos}>
          <ClientProviders>
            {/* Header and footer live here, not in each page. Mounted inside a
                page they remount on every navigation, which made the Navbar
                refetch the cart on every page view. */}
            <SiteChrome config={config} apiDown={!reachable} showcase={showcase}>
              {children}
            </SiteChrome>
          </ClientProviders>
          </SitePhotosProvider>
        </StoreConfigProvider>
      </body>
    </html>
  );
}
