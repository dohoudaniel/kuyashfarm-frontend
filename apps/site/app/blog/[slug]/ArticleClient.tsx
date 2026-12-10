"use client";

/**
 * The article itself.
 *
 * **The content is rendered as blocks, never as HTML** (spec 20). Each block
 * is a React component and all text is text (`components/blog/BlogContent`),
 * so nothing written in the back office is parsed as markup. The CSP allows
 * `'unsafe-inline'` scripts (see `next.config.ts`) on exactly that ground;
 * `tests/blog-article-content.test.tsx` keeps it true.
 *
 * A post without blocks (the offline fallback) shows its plain body as
 * paragraphs, as every post did before.
 */

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, Calendar, Clock, User } from "lucide-react";

import type { BlogPost } from "@/lib/api/blog";
import { BlogContent } from "@kuyash/site-kit/blog/BlogContent";
import { fromPlainText, type PublicBlogDoc } from "@kuyash/api/blog-content";

function articleContent(post: BlogPost): PublicBlogDoc {
  return post.content?.blocks?.length ? post.content : fromPlainText(post.body);
}

export function ArticleClient({ post, live }: { post: BlogPost; live: boolean }) {
  const content = articleContent(post);

  return (
    <main className="bg-cream">
    <article>
      <header className="relative bg-ink overflow-hidden">
        {post.cover_image && (
          <div className="absolute inset-0 z-0">
            <Image
              src={post.cover_image}
              alt=""
              fill
              sizes="100vw"
              className="object-cover opacity-25"
              priority
            />
            <div className="absolute inset-0 bg-linear-to-t from-ink to-ink/60" />
          </div>
        )}

        <div className="relative z-10 mx-auto max-w-3xl px-6 py-20 md:px-12">
          {/* Same wording as the listing, because it is the same situation and
              a reader hitting both should not have to work out whether they
              are two different problems. In the header block, past its top
              padding, so the fixed site header does not cover it (HN-8). */}
          {!live && (
            <p role="status" className="mb-6 rounded-lg bg-tone-warning-bg px-4 py-2 text-small text-tone-warning">
              Showing a recent article. Live updates are briefly unavailable.
            </p>
          )}

          <Link
            href="/blog"
            className="mb-6 inline-flex min-h-11 items-center gap-2 text-xs font-medium text-accent transition-colors hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" /> All articles
          </Link>

          <p className="mb-4 eyebrow text-on-dark-label">
            {post.category_label || post.category}
          </p>

          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="font-serif text-3xl font-bold leading-tight text-white md:text-5xl"
          >
            {post.title}
          </motion.h1>

          <p className="mt-5 text-base leading-relaxed text-white/70">{post.excerpt}</p>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-white/70">
            {post.author_name && (
              <span className="flex items-center gap-1.5">
                <User className="h-3.5 w-3.5" />
                {post.author_name}
                {post.author_role && <span className="text-white/60">· {post.author_role}</span>}
              </span>
            )}
            {post.published_at && (
              <span className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                {/*
                  Fixed locale and timezone, not the visitor's.
                  `toLocaleDateString()` with neither renders on the server in
                  the server's zone and in the browser in the reader's, so the
                  two disagree and React abandons the tree — the same
                  hydration failure class as the orbit diagram, arriving by a
                  different route.
                */}
                {new Date(post.published_at).toLocaleDateString("en-NG", {
                  timeZone: "Africa/Lagos",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </span>
            )}
            {post.read_minutes > 0 && (
              <span className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                {post.read_minutes} min read
              </span>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-6 py-16 md:px-12">
        {content.blocks.length > 0 ? (
          <BlogContent content={content} />
        ) : (
          <p className="rounded-2xl border border-dashed border-border py-12 text-center text-sm text-body">
            This piece has no body yet.
          </p>
        )}

        <footer className="mt-16 border-t border-border pt-8">
          <Link
            href="/blog"
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline"
          >
            <ArrowLeft className="h-4 w-4" /> Back to the blog
          </Link>
        </footer>
      </div>
    </article>
    </main>
  );
}
