/**
 * /about. The page itself is a Client Component (`AboutClient`, for its
 * motion); this server wrapper hands it the farm facts and the division count
 * (HN-5), so its figures come from the settings and the division list rather
 * than from literals. Both degrade to "not shown" when the API is unreachable.
 */

import { fetchShowcaseList } from "@/lib/api/showcase";
import { storeConfig } from "@/lib/api/store-config";
import { divisionCount, farmFacts } from "@/lib/facts";

import { AboutClient } from "./AboutClient";

export default async function AboutPage() {
  const [config, showcase] = await Promise.all([storeConfig(), fetchShowcaseList()]);
  return <AboutClient facts={farmFacts(config)} divisions={divisionCount(showcase)} />;
}
