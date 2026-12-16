/**
 * /about, after DESIGN's page. This server wrapper hands the body the store
 * settings, whose farm facts give the farm's size (HN-5), and the published
 * division count for the stat row. Both degrade to "not shown" when the API
 * is unreachable.
 */

import { fetchShowcaseList } from "@kuyash/api/showcase";
import { storeConfig } from "@kuyash/api/store-config";
import { divisionCount } from "@/lib/facts";

import { AboutClient } from "./AboutClient";

export default async function AboutPage() {
  const [config, showcase] = await Promise.all([storeConfig(), fetchShowcaseList()]);
  return <AboutClient config={config} divisions={divisionCount(showcase)} />;
}
