/**
 * driver.kuyashfarm.com: a driver's round, on a phone (spec 23).
 */

import type { Metadata, Viewport } from "next";
import "@kuyash/theme/globals.css";

import { Inter, Playfair_Display } from "next/font/google";

// The same faces as the site (spec 09): Playfair for headings, Inter for the rest.
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], display: "swap" });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "My round | Kuyash",
  robots: { index: false, follow: false },
};

/**
 * The keyboard shrinks the page instead of covering it: the "Who took it?"
 * sheet is fixed to the bottom, and on Android Chrome its button would
 * otherwise sit under the keyboard until the driver closed it.
 */
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${playfair.variable} ${inter.variable} antialiased`}>{children}</body>
    </html>
  );
}
