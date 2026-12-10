/**
 * /about (AB-7). This server wrapper hands the body the store settings: the
 * farm facts name the farm's size in the story (HN-5), and the contact
 * details fill the visit and contact block. Both degrade to "not shown" when
 * the API is unreachable.
 */

import { storeConfig } from "@kuyash/api/store-config";

import { AboutClient } from "./AboutClient";

export default async function AboutPage() {
  return <AboutClient config={await storeConfig()} />;
}
