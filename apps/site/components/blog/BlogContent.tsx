/**
 * A blog post's content on the public site (spec 20, FE-1).
 *
 * One component per block, and every piece of text is a React text node, so
 * nothing written in the back office is ever parsed as markup here. That is
 * what lets `next.config.ts` keep `'unsafe-inline'` scripts on the grounds
 * that no stored HTML is rendered; `tests/blog-article-content.test.tsx`
 * searches the source tree to keep it true.
 *
 * The back-office editor wraps its text in `BLOG_PROSE` too, so what staff
 * see while writing is what readers get.
 */

import { Fragment, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";

import { isSafeHref, type PublicBlock, type PublicBlogDoc, type Span } from "@kuyash/api/blog-content";

/** Shared with the editor, so writing looks like reading. */
export const BLOG_PROSE = [
  "text-base leading-[1.8] text-body md:text-[17px]",
  "[&_h2]:mt-10 [&_h2]:text-h2 [&_h2]:font-semibold [&_h2]:text-ink",
  "[&_h3]:mt-8 [&_h3]:text-h3 [&_h3]:font-semibold [&_h3]:text-ink",
  "[&_p]:mt-6 [&_ul]:mt-6 [&_ol]:mt-6 [&_blockquote]:mt-6 [&_figure]:mt-8 [&_hr]:my-10",
  "[&>*:first-child]:mt-0",
  "[&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-6 [&_ol]:pl-6 [&_li]:mt-2 [&_li_p]:mt-0",
  "[&_blockquote]:border-l-4 [&_blockquote]:border-brand [&_blockquote]:pl-5 [&_blockquote]:italic [&_blockquote]:text-ink",
  "[&_strong]:font-semibold [&_strong]:text-ink",
  "[&_a]:font-medium [&_a]:text-action [&_a]:underline [&_a]:underline-offset-2 [&_a:hover]:text-action-hover",
  "[&_hr]:border-border",
  "[&_figcaption]:mt-2 [&_figcaption]:text-small [&_figcaption]:text-body",
].join(" ");

/** Text with its line breaks as <br>. Never parsed. */
function lines(text: string): ReactNode {
  const parts = text.split("\n");
  return parts.map((part, index) => (
    <Fragment key={index}>
      {index > 0 && <br />}
      {part}
    </Fragment>
  ));
}

function SpanView({ span }: { span: Span }) {
  let node: ReactNode = lines(span.text);
  const marks = span.marks ?? [];

  if (marks.includes("italic")) node = <em>{node}</em>;
  if (marks.includes("bold")) node = <strong>{node}</strong>;

  // An address the server should have refused is shown as its words only.
  if (marks.includes("link") && span.href && isSafeHref(span.href)) {
    node = span.href.startsWith("/") ? (
      <Link href={span.href}>{node}</Link>
    ) : (
      <a href={span.href} target="_blank" rel="noopener noreferrer">
        {node}
      </a>
    );
  }

  return <>{node}</>;
}

function Spans({ spans }: { spans: Span[] }) {
  return (
    <>
      {spans.map((span, index) => (
        <SpanView key={index} span={span} />
      ))}
    </>
  );
}

function BlockView({ block }: { block: PublicBlock }) {
  switch (block.type) {
    case "paragraph":
      return (
        <p>
          <Spans spans={block.text} />
        </p>
      );
    case "heading":
      return block.level === 2 ? (
        <h2>
          <Spans spans={block.text} />
        </h2>
      ) : (
        <h3>
          <Spans spans={block.text} />
        </h3>
      );
    case "quote":
      return (
        <blockquote>
          <Spans spans={block.text} />
        </blockquote>
      );
    case "list": {
      const items = block.items.map((item, index) => (
        <li key={index}>
          <Spans spans={item} />
        </li>
      ));
      return block.ordered ? <ol>{items}</ol> : <ul>{items}</ul>;
    }
    case "image":
      return (
        <figure>
          <Image
            src={block.url}
            alt={block.alt}
            width={block.width || 1200}
            height={block.height || 800}
            sizes="(min-width: 768px) 720px, 100vw"
            className="h-auto w-full rounded-card"
          />
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
    case "divider":
      return <hr />;
    default:
      return null;
  }
}

export function BlogContent({ content }: { content: PublicBlogDoc }) {
  return (
    <div className={BLOG_PROSE}>
      {content.blocks.map((block, index) => (
        <BlockView key={index} block={block} />
      ))}
    </div>
  );
}
