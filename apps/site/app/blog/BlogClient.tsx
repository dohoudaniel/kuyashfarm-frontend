"use client";

import { useState, useMemo } from "react";
import { m as motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import { SitePhoto } from "@kuyash/site-kit/site-photos/SitePhoto";
import Link from "next/link";
import {
  Search, ArrowRight, Clock, ChevronRight,
  Bird, Beef, Fish, Wheat, Sprout, LayoutDashboard,
  TrendingUp, Leaf,
  type LucideIcon,
} from "lucide-react";
import { BLOG_GUIDE_SECTIONS, type FallbackBlogPost } from "@/lib/data/blog";
import type { BlogCategory as ApiBlogCategory, BlogPostCard as ApiBlogPost } from "@/lib/api/blog";
import { EmptyState } from "@kuyash/ui";
import { BlogNewsletter } from "./BlogNewsletter";
import { DemoLabel } from "./DemoLabel";
import { initials } from "@kuyash/ui/utils";
import { formatPostDate } from "@/lib/post-date";

/**
 * The card shape this page renders.
 *
 * Kept as the fallback file's shape rather than the API's, because the whole
 * layout below was written against it and rewriting 450 lines of presentation
 * to chase a field rename would be change for its own sake. The page maps API
 * posts into it once, at the top, which is the only place the two shapes have
 * to agree. `demo`: the API's `is_demo` (staging's BLOG_DEMO_POSTS), labelled
 * wherever the post appears.
 */
type BlogPost = FallbackBlogPost & { demo: boolean };

/** One mapping, so the rest of the file never has to know where a post came from. */
function fromApi(post: ApiBlogPost): BlogPost {
  return {
    id: post.id,
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    category: post.category_label,
    author: post.author_name,
    authorRole: post.author_role,
    authorInitials: initials(post.author_name),
    date: formatPostDate(post.published_at),
    readTime: `${post.read_minutes} min read`,
    image: post.cover_image ?? "",
    featured: post.is_featured,
    popular: post.is_popular,
    demo: post.is_demo,
  };
}

/** An icon per API category (`core.models.BlogCategory`); Leaf for anything new. */
const CATEGORY_ICON: Record<string, LucideIcon> = {
  POULTRY: Bird,
  LIVESTOCK: Beef,
  CROPS: Wheat,
  FISHERIES: Fish,
  SOIL: Sprout,
  MANAGEMENT: LayoutDashboard,
  AGRIBUSINESS: TrendingUp,
};

/** A sidebar row. `name` is the label posts carry, which is what filtering compares. */
interface SidebarCategory {
  key: string;
  name: string;
  count: number;
  Icon: LucideIcon;
}

/**
 * The sidebar's categories (Phase 6, CMS-3): the API's, with live counts, and
 * only those with posts, since a link that filters to nothing reads as broken.
 * Without the API's list (outage, fallback articles) they come from the posts
 * on the page.
 */
function sidebarCategories(
  api: ApiBlogCategory[] | undefined,
  posts: { category: string }[],
): SidebarCategory[] {
  if (api && api.length > 0) {
    return api
      .filter((row) => row.count > 0)
      .map((row) => ({
        key: row.value,
        name: row.label,
        count: row.count,
        Icon: CATEGORY_ICON[row.value] ?? Leaf,
      }));
  }
  const counts = new Map<string, number>();
  for (const p of posts) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
  return [...counts].map(([name, count]) => ({ key: name, name, count, Icon: Leaf }));
}

/* ─── author avatar ─── */
function AuthorAvatar({ initials }: { initials: string }) {
  return (
    <span className="inline-flex w-7 h-7 rounded-full bg-primary items-center justify-center text-white text-caption font-bold shrink-0">
      {initials}
    </span>
  );
}

/* ─── category pill ─── */
function CategoryPill({ name }: { name: string }) {
  return (
    <span className="inline-block text-caption font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-primary text-white">
      {name}
    </span>
  );
}

/* ─── article card ─── */
/**
 * A card's cover, or the "No photograph yet" placeholder other screens use
 * (P8-A-5). A post may have no cover, and an empty `src` draws the browser's
 * broken-image icon. `compact` is the sidebar's 56 px thumbnail: icon only.
 */
function Cover({
  post,
  sizes,
  className,
  priority,
  compact = false,
}: {
  post: BlogPost;
  sizes: string;
  className: string;
  priority?: boolean;
  compact?: boolean;
}) {
  if (post.image) {
    return <Image src={post.image} alt={post.title} fill sizes={sizes} className={className} priority={priority} />;
  }
  return (
    <div
      role="img"
      aria-label={`No photo of ${post.title}`}
      className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-tone-neutral-bg text-small text-tone-neutral"
    >
      <Leaf className={compact ? "h-5 w-5" : "h-6 w-6"} aria-hidden />
      {!compact && <span aria-hidden>No photograph yet</span>}
    </div>
  );
}

function ArticleCard({ post, index }: { post: BlogPost; index: number }) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      className="group bg-white border border-border hover:border-edge hover:shadow-lg rounded-2xl overflow-hidden transition-all duration-300 flex flex-col"
    >
      {/* Image */}
      <div className="relative h-52 overflow-hidden shrink-0">
        <Cover
          post={post}
          sizes="(max-width:640px) 100vw,(max-width:1024px) 50vw,33vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {post.image && <div className="absolute inset-0 bg-linear-to-t from-black/30 to-transparent" />}
        <div className="absolute top-3 left-3">
          <CategoryPill name={post.category} />
        </div>
      </div>

      {/* Content */}
      <div className="p-5 flex flex-col flex-1">
        {post.demo && <DemoLabel className="mb-3 self-start" />}
        <h3 className="font-serif text-lg font-bold text-ink leading-tight mb-2 group-hover:text-primary transition-colors duration-200">
          {post.title}
        </h3>
        <p className="text-body text-sm leading-relaxed font-sans mb-4 flex-1 line-clamp-3">
          {post.excerpt}
        </p>

        {/* Meta */}
        <div className="flex items-center justify-between pt-4 border-t border-border">
          <div className="flex items-center gap-2">
            <AuthorAvatar initials={post.authorInitials} />
            <div>
              <p className="text-caption font-semibold text-ink leading-none">{post.author}</p>
              <p className="text-caption text-body mt-0.5">{post.date}</p>
            </div>
          </div>
          <div className="flex items-center gap-1 text-caption text-body font-sans">
            <Clock className="w-3 h-3" />
            {post.readTime}
          </div>
        </div>

        <Link
          href={`/blog/${post.slug}`}
          className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary group-hover:gap-3 transition-all duration-200"
        >
          Read more <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </motion.article>
  );
}

/* ══════════════════════════════════════════════
   MAIN CLIENT
══════════════════════════════════════════════ */
export function BlogClient({
  posts: apiPosts,
  categories: apiCategories,
  live,
}: {
  posts: ApiBlogPost[];
  /** `GET /blog/categories/`. Absent when the API's list is not usable. */
  categories?: ApiBlogCategory[];
  /** False when the fallback articles were used because the API was down. */
  live: boolean;
}) {
  const BLOG_POSTS = useMemo(() => apiPosts.map(fromApi), [apiPosts]);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  // Live and empty: nothing is published yet. With the API down the fallback
  // articles are here instead, so this is never an outage.
  const isEmpty = live && BLOG_POSTS.length === 0;
  // Demo posts come only from a local or staging API (BLOG_DEMO_POSTS).
  const hasDemo = BLOG_POSTS.some((p) => p.demo);

  const featuredPost = BLOG_POSTS.find((p) => p.featured) ?? BLOG_POSTS[0];
  const popularPosts = BLOG_POSTS.filter(p => p.popular && !p.featured).slice(0, 5);
  const latestPosts = BLOG_POSTS.filter(p => !p.featured);

  const categories = useMemo(
    () => sidebarCategories(apiCategories, BLOG_POSTS),
    [apiCategories, BLOG_POSTS],
  );

  const filteredPosts = useMemo(() => {
    return latestPosts.filter(p => {
      const matchesSearch = search.trim() === "" ||
        p.title.toLowerCase().includes(search.toLowerCase()) ||
        p.excerpt.toLowerCase().includes(search.toLowerCase()) ||
        p.category.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = activeCategory === "All" || p.category === activeCategory;
      return matchesSearch && matchesCategory;
    });
  }, [search, activeCategory, latestPosts]);

  return (
    <main className="min-h-screen bg-cream">

      {/* ══ HERO ══ */}
      <section className="relative bg-ink overflow-hidden">
        {/* background image */}
        <div className="absolute inset-0 z-0">
          <SitePhoto
            place="blog.hero"
            fill
            // Genuinely full-bleed, so 100vw is the honest answer rather than
            // the default this would fall back to.
            sizes="100vw"
            className="object-cover opacity-30"
            priority
          />
          <div className="absolute inset-0 bg-linear-to-r from-ink via-ink/80 to-transparent" />
        </div>

        {/* subtle grid */}
        <div className="absolute inset-0 z-0 opacity-[0.04]"
          style={{
            backgroundImage: `linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)`,
            backgroundSize: "60px 60px",
          }} />

        <div className="relative z-10 max-w-7xl 2xl:max-w-[1536px] mx-auto px-6 md:px-12 lg:px-16 py-24 md:py-32">
          {/*
            Said out loud when the API could not be reached and these are the
            fallback articles. Passing stale content off as current is the one
            thing worse than the outage itself. Inside the hero, past its top
            padding: at the top of the page the fixed header covered it (HN-8).
          */}
          {!live && (
            <p
              role="status"
              className="mb-6 inline-block rounded-lg bg-tone-warning-bg px-4 py-2 text-small text-tone-warning"
            >
              Showing recent articles. Live updates are briefly unavailable.
            </p>
          )}

          {/* Demo posts are said out loud too: they stand in for real ones
              only so the layout can be seen on a test site. */}
          {hasDemo && (
            <p
              role="status"
              className="mb-6 inline-block rounded-lg bg-tone-warning-bg px-4 py-2 text-small text-tone-warning"
            >
              These are demo posts, shown on this test site until the first real article is published.
            </p>
          )}

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="eyebrow text-on-dark-label mb-4"
          >
            Practical knowledge for modern agriculture
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="font-serif font-bold text-white leading-[1.05] max-w-2xl mb-5"
            style={{ fontSize: "clamp(2.5rem, 5vw, 4.5rem)" }}
          >
            Knowledge that{" "}
            <span className="text-transparent bg-clip-text"
              style={{ backgroundImage: "linear-gradient(135deg, var(--accent-green) 0%, var(--wheat) 100%)" }}>
              grows
            </span>{" "}
            with farmers.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="text-white/70 font-sans leading-relaxed max-w-xl mb-10"
            style={{ fontSize: "clamp(0.95rem, 1.2vw, 1.1rem)" }}
          >
            Research, practical guides and field-tested insights to help you farm better, smarter and sustainably.
          </motion.p>

          {/* Search bar: only with articles to search */}
          {!isEmpty && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="relative max-w-lg"
            >
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-body" />
              <input
                aria-label="Search articles"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search articles, e.g. tomato blight, dry season, poultry feed"
                className="w-full pl-11 pr-4 py-4 bg-white/10 border border-control-on-dark backdrop-blur-md text-white placeholder:text-white/35 rounded-xl text-base font-sans outline-none focus:border-accent focus:bg-white/15 transition-all duration-200"
              />
            </motion.div>
          )}
        </div>
      </section>

      {/* ══ MAIN BODY ══ */}
      {isEmpty ? (
        // Nothing published yet, from a healthy API (HN-8): say so in DESIGN's
        // layout, main column and sidebar, and offer the newsletter and the
        // shop. No sample articles (they are for an outage only), and no
        // guide cards, categories or popular list: each would point at
        // articles that do not exist.
        <div className="max-w-7xl 2xl:max-w-[1536px] mx-auto px-6 md:px-12 lg:px-16 py-14">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-10">
            <section aria-labelledby="blog-latest">
              <h2 id="blog-latest" className="mb-5 eyebrow text-label">
                Latest articles
              </h2>
              <EmptyState
                title="No articles yet"
                description="Our first articles are on the way. Join the newsletter and we will email you when they are published."
                icon={Leaf}
                action={{ label: "Browse the shop", href: "/shop" }}
              />
            </section>
            <aside className="lg:sticky lg:top-20 lg:self-start">
              <BlogNewsletter firstArticle />
            </aside>
          </div>
        </div>
      ) : (
      <div className="max-w-7xl 2xl:max-w-[1536px] mx-auto px-6 md:px-12 lg:px-16 py-14">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-10">

          {/* ── LEFT COLUMN ── */}
          <div>

            {/* FEATURED ARTICLE */}
            {!search && activeCategory === "All" && (
              <section className="mb-14">
                <p className="mb-5 eyebrow text-label">
                  Featured article
                </p>
                <motion.article
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5 }}
                  className="group grid grid-cols-1 md:grid-cols-2 gap-0 bg-white border border-border hover:border-edge hover:shadow-xl rounded-2xl overflow-hidden transition-all duration-300"
                >
                  {/* Image */}
                  <div className="relative h-64 md:h-full min-h-[280px] overflow-hidden">
                    <Cover
                      post={featuredPost}
                      sizes="(max-width:768px) 100vw, 50vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                      priority
                    />
                    {featuredPost.image && (
                      <div className="absolute inset-0 bg-linear-to-t from-black/40 to-transparent" />
                    )}
                  </div>

                  {/* Content */}
                  <div className="p-8 flex flex-col justify-center">
                    <div className="flex flex-wrap items-center gap-2">
                      <CategoryPill name={featuredPost.category} />
                      {featuredPost.demo && <DemoLabel />}
                    </div>
                    <h2 className="font-serif text-2xl md:text-3xl font-bold text-ink leading-tight mt-4 mb-3 group-hover:text-primary transition-colors duration-200">
                      {featuredPost.title}
                    </h2>
                    <p className="text-body text-sm leading-relaxed font-sans mb-6 line-clamp-3">
                      {featuredPost.excerpt}
                    </p>
                    <div className="flex items-center gap-3 mb-6">
                      <AuthorAvatar initials={featuredPost.authorInitials} />
                      <div>
                        <p className="text-xs font-semibold text-ink">{featuredPost.author}</p>
                        <p className="text-caption text-body">{featuredPost.date} · {featuredPost.readTime}</p>
                      </div>
                    </div>
                    <Link
                      href={`/blog/${featuredPost.slug}`}
                      className="inline-flex items-center gap-2 bg-primary text-white font-semibold text-sm px-6 py-3 rounded-full hover:bg-secondary transition-colors duration-200 self-start"
                    >
                      Read article <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </motion.article>
              </section>
            )}

            {/* LATEST ARTICLES */}
            <section>
              <div className="flex items-center justify-between mb-6">
                <p className="eyebrow text-label">
                  {search || activeCategory !== "All" ? "Search results" : "Latest articles"}
                </p>
              </div>

              <AnimatePresence mode="popLayout">
                {filteredPosts.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {filteredPosts.map((post, i) => (
                      <ArticleCard key={post.id} post={post} index={i} />
                    ))}
                  </div>
                ) : (
                  <motion.div
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    className="text-center py-16 bg-white rounded-2xl border border-border"
                  >
                    <p className="font-serif text-lg font-bold text-ink mb-2">No articles found</p>
                    <p className="text-sm text-body font-sans">Try a different search term or category.</p>
                    <button onClick={() => { setSearch(""); setActiveCategory("All"); }}
                      className="mt-5 text-sm font-semibold text-primary border border-edge px-4 py-2 rounded-full hover:bg-mist transition-colors">
                      Clear filters
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>

            {/* GUIDE SECTIONS — 3 uniform cards */}
            {!search && activeCategory === "All" && (
              <section className="mt-14">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  {BLOG_GUIDE_SECTIONS.map((section) => (
                    <div key={section.title}
                      className="group relative rounded-2xl overflow-hidden border border-border hover:border-edge hover:shadow-lg transition-all duration-300 bg-white">
                      {/* Image */}
                      <div className="relative h-36 overflow-hidden">
                        <Image src={section.image} alt={section.title} fill
                          sizes="(max-width:640px) 100vw,(max-width:1024px) 50vw,25vw"
                          className="object-cover transition-transform duration-500 group-hover:scale-105" />
                        <div className="absolute inset-0 bg-ink/25" />
                        <div className="absolute top-0 left-0 right-0 h-0.5 bg-primary" />
                      </div>
                      {/* Content */}
                      <div className="p-5">
                        <h3 className="font-serif font-bold text-ink text-sm mb-2">{section.title}</h3>
                        <p className="text-xs text-body font-sans leading-relaxed mb-4">{section.description}</p>
                        <Link href={section.href}
                          className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-primary border border-edge px-4 rounded-full hover:bg-mist transition-colors">
                          {section.cta} <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* ── RIGHT SIDEBAR ── */}
          <aside className="space-y-8 lg:sticky lg:top-20 lg:self-start lg:max-h-[calc(100vh-5rem)] lg:overflow-y-auto">

            {/* BROWSE CATEGORIES */}
            <div className="bg-white border border-border rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-border">
                <p className="eyebrow text-label">
                  Browse categories
                </p>
              </div>
              <div className="divide-y divide-border">
                <button
                  onClick={() => setActiveCategory("All")}
                  className={`w-full flex items-center justify-between px-5 py-3 text-sm font-sans transition-colors duration-150 ${activeCategory === "All" ? "bg-mist text-primary font-semibold" : "text-body hover:bg-canvas"}`}
                >
                  <span className="flex items-center gap-3">
                    <Leaf className="w-4 h-4 text-accent" />
                    All articles
                  </span>
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${activeCategory === "All" ? "bg-primary text-white" : "bg-canvas text-body"}`}>
                    {BLOG_POSTS.length}
                  </span>
                </button>
                {categories.map(cat => {
                  const Icon = cat.Icon;
                  const isActive = activeCategory === cat.name;
                  return (
                    <button
                      key={cat.key}
                      onClick={() => setActiveCategory(isActive ? "All" : cat.name)}
                      className={`w-full flex items-center justify-between px-5 py-3 text-sm font-sans transition-colors duration-150 ${isActive ? "bg-mist text-primary font-semibold" : "text-body hover:bg-canvas"}`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className={`w-4 h-4 ${isActive ? "text-primary" : "text-accent"}`} />
                        {cat.name}
                      </span>
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${isActive ? "bg-primary text-white" : "bg-canvas text-body"}`}>
                        {cat.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* STAY INFORMED */}
            <BlogNewsletter />

            {/* POPULAR ARTICLES */}
            <div className="bg-white border border-border rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-border">
                <p className="eyebrow text-label">
                  Popular articles
                </p>
              </div>
              <div className="divide-y divide-border">
                {popularPosts.map((post) => (
                  <Link key={post.id} href={`/blog/${post.slug}`}
                    className="group flex items-start gap-3 px-5 py-4 hover:bg-canvas/50 transition-colors">
                    <div className="relative w-14 h-14 rounded-xl overflow-hidden shrink-0">
                      <Cover post={post} className="object-cover" sizes="56px" compact />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-ink leading-snug group-hover:text-primary transition-colors line-clamp-2 mb-1">
                        {post.title}
                      </p>
                      <p className="text-caption text-body font-sans">{post.date}</p>
                      {post.demo && <DemoLabel className="mt-1.5" />}
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-body group-hover:text-primary shrink-0 mt-1 transition-colors" />
                  </Link>
                ))}
              </div>
            </div>

          </aside>
        </div>
      </div>
      )}
    </main>
  );
}
