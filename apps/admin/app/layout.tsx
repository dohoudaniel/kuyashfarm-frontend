/**
 * admin.kuyashfarm.com: the whole back office, for administrators (spec 23).
 *
 * The screens are the site's back office, from packages/backoffice. The store
 * settings and the chosen site photographs are fetched here, as on the site,
 * because the service and project previews render with them.
 */

import type { Metadata } from "next";
import "@kuyash/theme/globals.css";

import { storeConfig } from "@kuyash/api/store-config";
import { BackofficeApp } from "@kuyash/backoffice/BackofficeApp";
import { StoreConfigProvider } from "@kuyash/site-kit/contact/StoreConfigContext";
import { fetchSitePhotos } from "@kuyash/site-kit/site-photos/fetch";
import { SitePhotosProvider } from "@kuyash/site-kit/site-photos/SitePhotosContext";

import { Inter, Playfair_Display } from "next/font/google";

// The same faces as the site (spec 09): Playfair for headings, Inter for the rest.
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], display: "swap" });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Back office | Kuyash", template: "%s | Kuyash back office" },
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [config, photos] = await Promise.all([storeConfig(), fetchSitePhotos()]);
  return (
    <html lang="en">
      {/* Extensions such as Grammarly add attributes to the body element before React
          takes over; this ignores attribute differences on the body element only. */}
      <body className={`${playfair.variable} ${inter.variable} antialiased`} suppressHydrationWarning>
        <StoreConfigProvider config={config}>
          <SitePhotosProvider photos={photos}>
            <BackofficeApp app="admin" siteUrl={process.env.SITE_URL ?? ""}>
              {children}
            </BackofficeApp>
          </SitePhotosProvider>
        </StoreConfigProvider>
      </body>
    </html>
  );
}
