/**
 * On-demand revalidation (Phase 6, CMS-1; product-docs/08_CMS_SPEC.md).
 *
 * Public pages cache their API data for 60 to 300 seconds (`fetchPublic`), so
 * a back-office edit used to reach the site minutes later, and the first
 * visitor after that still got the old page. The backend now calls this after
 * a content save, naming the cache tags that content feeds (`products`,
 * `product:<slug>`, `blog`, ...). Each one is expired at once: the next visit
 * rebuilds from the API instead of serving the stale copy.
 *
 * Guarded by a shared secret (`REVALIDATE_SECRET`, the same value as the
 * backend's). Without the variable the route refuses everything rather than
 * running open. It can only expire cache entries, never read or change data,
 * but expiring all of them repeatedly would make every visit a cold one.
 */

import { timingSafeEqual } from "node:crypto";

import { revalidateTag } from "next/cache";

/** Our tags: lowercase words, colons, hyphens, underscores. At most 256 chars (Next's limit). */
const TAG = /^[a-z0-9][a-z0-9:_-]{0,255}$/;
const MAX_TAGS = 100;

function authorised(header: string | null, secret: string): boolean {
  if (!header?.startsWith("Bearer ")) return false;
  const given = Buffer.from(header.slice("Bearer ".length));
  const expected = Buffer.from(secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.REVALIDATE_SECRET ?? "";
  if (!secret) {
    return Response.json({ error: "Revalidation is not configured." }, { status: 503 });
  }
  if (!authorised(request.headers.get("authorization"), secret)) {
    return Response.json({ error: "Unauthorised." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "The body must be JSON." }, { status: 400 });
  }

  const tags = (body as { tags?: unknown } | null)?.tags;
  if (
    !Array.isArray(tags) ||
    tags.length === 0 ||
    tags.length > MAX_TAGS ||
    !tags.every((tag): tag is string => typeof tag === "string" && TAG.test(tag))
  ) {
    return Response.json(
      { error: `Send {"tags": [...]}: 1 to ${MAX_TAGS} tags like "products" or "product:bananas".` },
      { status: 400 },
    );
  }

  for (const tag of tags) {
    // `{ expire: 0 }`: the next read is a cache miss, not a stale copy served
    // while the rebuild runs. Staff checking their edit see it on the first load.
    revalidateTag(tag, { expire: 0 });
  }
  return Response.json({ revalidated: tags });
}
