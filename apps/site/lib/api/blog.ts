/**
 * Blog posts.
 *
 * Published posts come from the database and are written in the back office.
 * `fetchPosts` falls back to `lib/data/blog.ts` only when the API request
 * fails, so a backend outage degrades the page to stale-but-present rather
 * than to a blank screen. An empty answer from a healthy API is a real answer:
 * the page says "No articles yet" (HN-8, owner decision 8 December 2026,
 * replacing the 7 December rule that showed the samples then too).
 *
 * The fallback is deliberately *only* for failure. It is never merged with
 * live posts: two sources on one page means nobody can tell which article is
 * real, and an old hardcoded piece would outrank something just published.
 */

import { ApiError, fetchPublic } from "@kuyash/api/client";
import { TAGS } from "@kuyash/api/cache-tags";
import type { Paginated } from "@kuyash/api/types";
import { BLOG_POSTS, type FallbackBlogPost } from "@/lib/data/blog";
import { fromPlainText, type PublicBlogDoc } from "@kuyash/api/blog-content";

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  /** Plain text derived from `content`, for search and the card's fallback. */
  body: string;
  /** The article itself, as checked blocks; never HTML (spec 20). */
  content: PublicBlogDoc;
  category: string;
  category_label: string;
  /** The uploaded cover, else an older post's pasted URL, else null (CMS-3). */
  cover_image: string | null;
  author_name: string;
  author_role: string;
  read_minutes: number;
  is_featured: boolean;
  /** Staff's pick for the sidebar's Popular Articles; nothing counts reads. */
  is_popular: boolean;
  published_at: string;
  /**
   * A demo post: only from a local or staging API with `BLOG_DEMO_POSTS` on,
   * and only while nothing real is published. Labelled, noindex, and kept out
   * of the sitemap (owner decision "Empty state + demo env", 17 December 2026).
   */
  is_demo: boolean;
}

/** What a list of posts shows: everything but the article itself. */
export type BlogPostCard = Omit<BlogPost, "body" | "content">;

/** Shape the fallback like the API so the page renders one thing. */
function asPost(post: FallbackBlogPost): BlogPost {
  return {
    id: post.id,
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    body: post.content ?? "",
    content: fromPlainText(post.content ?? ""),
    category: post.category.toUpperCase(),
    category_label: post.category,
    cover_image: post.image,
    author_name: post.author,
    author_role: post.authorRole,
    read_minutes: Number.parseInt(post.readTime, 10) || 4,
    is_featured: Boolean(post.featured),
    is_popular: Boolean(post.popular),
    published_at: post.date,
    is_demo: false,
  };
}

/**
 * Published posts, newest first.
 *
 * Returns `{ posts, live }`. `live` is false when the request failed and the
 * fallback was used, so the page can say so rather than presenting stale
 * content as current. `live` with no posts means nothing is published yet.
 */
export async function fetchPosts(): Promise<{ posts: BlogPost[]; live: boolean }> {
  try {
    /**
     * **Paginated, and typing it as an array was a silent outage.**
     *
     * `/blog/` sets no `pagination_class = None`, so it answers with
     * `{results, count, page, pages, next, previous}` — not the bare array
     * seven other endpoints return. This was typed as `BlogPost[]`, which
     * TypeScript could not catch because the value is cast at the network
     * boundary, not inspected.
     *
     * The failure was invisible in the worst way: `posts.length` on an object
     * is `undefined`, `undefined > 0` is `false`, so every request fell
     * through to the hardcoded fallback. The page rendered articles, looked
     * entirely healthy, and **nothing written in the back office could ever
     * appear on it** — the exact bug the blog was built to eliminate.
     */
    // `page_size=100`: the page filters by category in the browser, so every
    // post a sidebar count includes has to be here (CMS-3). The server's cap.
    //
    // `offlineFallback: null`, not an empty page: `fetchPublic` hands back the
    // fallback on any failure (an error status, a timeout, an unreadable
    // body), and an empty page would make an outage look like an empty blog.
    // `null` keeps the build from failing with the API down and still says
    // "failed".
    const page = await fetchPublic<Paginated<BlogPost> | null>("/blog/?page_size=100", {
      tags: [TAGS.blog],
      offlineFallback: null,
    });

    // Healthy and empty is a real answer: nothing is published yet (HN-8).
    if (page && Array.isArray(page.results)) return { posts: page.results, live: true };
  } catch {
    // Falls through to the fallback below.
  }

  return { posts: BLOG_POSTS.map(asPost), live: false };
}

/**
 * One post, by slug.
 *
 * Returns `null` when nothing has that slug, so the page can answer 404
 * rather than render an empty article — a blank post with a working layout
 * reads as a broken site, where a 404 reads as a wrong address.
 *
 * The fallback applies here too, and for the same reason as the listing: if
 * the API is down, a visitor following a link from the listing must not land
 * on an error. Fallback entries carry no body — they were written as cards,
 * not articles — so the excerpt stands in, which is honest about there being
 * nothing more rather than pretending the article failed to load.
 *
 * Only when the request fails (HN-8): a 404 from the API is an answer, so a
 * sample's address 404s while the API is healthy, as the listing shows no
 * samples then. One gap: a spun-down host that answers 404 from its edge
 * (see `fetchPublic`) reads as "no such post" here, while the listing shows
 * the samples; following one then gives a 404 until the API is back.
 */
export async function fetchPost(slug: string): Promise<{ post: BlogPost; live: boolean } | null> {
  try {
    const post = await fetchPublic<BlogPost>(`/blog/${slug}/`, {
      tags: [TAGS.blog, TAGS.blogPost(slug)],
    });
    return { post, live: true };
  } catch (error) {
    // The API answered that it has no such post: the address is wrong.
    if (error instanceof ApiError && error.status === 404) return null;
    // Anything else is a failure: look in the fallback, and if it is not
    // there either, the address is wrong.
  }

  const fallback = BLOG_POSTS.find((entry) => entry.slug === slug);
  if (!fallback) return null;

  const post = asPost(fallback);
  return { post: { ...post, body: post.body || fallback.excerpt }, live: false };
}

/** One row of `GET /blog/categories/` (Phase 6, CMS-3). */
export interface BlogCategory {
  /** What `post.category` holds, e.g. "POULTRY". */
  value: string;
  /** What `post.category_label` holds, e.g. "Poultry farming". */
  label: string;
  /** Live posts only: drafts and scheduled posts are not counted. */
  count: number;
}

/**
 * The blog's categories, from the server's own list.
 *
 * The sidebar used to hardcode ten with invented counts, and five of the
 * seven real categories matched none of them. An empty list on failure: the
 * page then derives categories from the posts it has, never the old list.
 */
export async function fetchBlogCategories(): Promise<BlogCategory[]> {
  try {
    return await fetchPublic<BlogCategory[]>("/blog/categories/", {
      tags: [TAGS.blog],
      offlineFallback: [],
    });
  } catch {
    return [];
  }
}
