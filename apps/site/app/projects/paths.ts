import { fetchShowcaseList } from "@kuyash/api/showcase";
import { BUILT_IN_PROJECT_CONTENT } from "@kuyash/site-kit/data/projects-builtin";

/**
 * The project addresses for the sitemap (SP-3, SP-6): the index, the
 * built-in pages, then published project records with a new slug. With the
 * API down, the built-in pages are still listed.
 */
export async function projectPaths(): Promise<string[]> {
  let records: Awaited<ReturnType<typeof fetchShowcaseList>> = [];
  try {
    records = await fetchShowcaseList();
  } catch {
    records = [];
  }
  const builtIn = BUILT_IN_PROJECT_CONTENT.map((project) => project.slug);
  const published = records
    .filter((record) => record.kind === "PROJECT" && !builtIn.includes(record.slug))
    .map((record) => record.slug);
  return ["/projects", ...[...builtIn, ...published].map((slug) => `/projects/${slug}`)];
}
