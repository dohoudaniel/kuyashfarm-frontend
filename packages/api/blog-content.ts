/**
 * A blog post's content (spec 20): checked blocks, never HTML.
 *
 * The API stores and returns `{ version: 1, blocks: [...] }` and refuses
 * anything else (`core/blog_content.py`). The article renders the blocks with
 * one React component each (`components/blog/BlogContent.tsx`); the back
 * office edits them with Tiptap, whose own document is converted here in both
 * directions. The conversion is lossy on purpose: whatever the editor holds,
 * pasted Word markup included, comes out as something the server accepts.
 */

export type Mark = "bold" | "italic" | "link";

export interface Span {
  text: string;
  marks?: Mark[];
  /** Present exactly when `marks` includes "link". */
  href?: string;
}

export type Block =
  | { type: "paragraph"; text: Span[] }
  | { type: "quote"; text: Span[] }
  | { type: "heading"; level: 2 | 3; text: Span[] }
  | { type: "list"; ordered: boolean; items: Span[][] }
  | { type: "image"; image: string; alt: string; caption?: string }
  | { type: "divider" };

export interface BlogDoc {
  version: 1;
  blocks: Block[];
}

export interface ImageInfo {
  url: string;
  width: number;
  height: number;
}

/** In public payloads, image blocks also carry their address and size. */
export type PublicBlock = Exclude<Block, { type: "image" }> | (Extract<Block, { type: "image" }> & ImageInfo);

export interface PublicBlogDoc {
  version: 1;
  blocks: PublicBlock[];
}

const WORDS_PER_MINUTE = 200;

/**
 * The same rule as the server: https, mailto, tel or one leading slash.
 * "//host" is another site, and so is "/\host", because a browser reads "\" as
 * "/" (A4 SEC-18). Plain http is refused.
 */
const SAFE_HREF = /^(?:https:\/\/[^\s\\\x00-\x1f\x7f]+|mailto:[^\s\\\x00-\x1f\x7f]+|tel:[+\d][\d\s().-]*|\/(?!\/)[^\s\\\x00-\x1f\x7f]*)$/i;

export function isSafeHref(href: string): boolean {
  return href.length <= 500 && SAFE_HREF.test(href);
}

/** A loose reading of whatever the API sent, for older payloads without content. */
export function asDoc(value: unknown, fallbackBody = ""): BlogDoc {
  if (
    value &&
    typeof value === "object" &&
    Array.isArray((value as { blocks?: unknown }).blocks) &&
    (value as { blocks: unknown[] }).blocks.length > 0
  ) {
    return value as BlogDoc;
  }
  return fromPlainText(fallbackBody);
}

type ParagraphBlock = Extract<Block, { type: "paragraph" }>;

/** Paragraphs only, so the result is a valid `BlogDoc` and `PublicBlogDoc` alike. */
export function fromPlainText(body: string): { version: 1; blocks: ParagraphBlock[] } {
  return {
    version: 1,
    blocks: (body ?? "")
      .split(/\n\s*\n/)
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part): ParagraphBlock => ({ type: "paragraph", text: [{ text: part }] })),
  };
}

function spansText(spans: Span[]): string {
  return spans.map((span) => span.text).join("");
}

export function plainText(doc: { blocks: readonly (Block | PublicBlock)[] }): string {
  return doc.blocks
    .map((block) => {
      if (block.type === "list") return block.items.map(spansText).join("\n");
      if ("text" in block) return spansText(block.text);
      return "";
    })
    .map((part) => part.trim())
    .filter(Boolean)
    .join("\n\n");
}

export function readMinutes(doc: BlogDoc): number {
  const words = plainText(doc).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

// ─────────────────────────────────────────────────────────────── Tiptap side

/** The part of Tiptap's JSON document this module reads and writes. */
export interface TiptapNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TiptapNode[];
  text?: string;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
}

function sameMarks(a: Span, b: Span): boolean {
  return (a.marks ?? []).join() === (b.marks ?? []).join() && a.href === b.href;
}

/** Text and line breaks inside one block, as spans; neighbours merged. */
function inlineSpans(nodes: TiptapNode[] | undefined): Span[] {
  const spans: Span[] = [];

  const push = (span: Span) => {
    const last = spans[spans.length - 1];
    if (last && sameMarks(last, span)) last.text += span.text;
    else spans.push(span);
  };

  for (const node of nodes ?? []) {
    if (node.type === "hardBreak") {
      push({ text: "\n" });
      continue;
    }
    if (node.type !== "text" || !node.text) {
      // Anything else inline (an unknown node): keep its words.
      if (node.content) for (const span of inlineSpans(node.content)) push(span);
      continue;
    }

    const marks: Mark[] = [];
    let href: string | undefined;
    for (const mark of node.marks ?? []) {
      if (mark.type === "bold" || mark.type === "italic") marks.push(mark.type);
      if (mark.type === "link") {
        const value = String(mark.attrs?.href ?? "").trim();
        if (isSafeHref(value)) href = value;
      }
    }
    if (href) marks.push("link");

    // One fixed order, so equal marks compare equal and the server sees no duplicates.
    const ordered = (["bold", "italic", "link"] as const).filter((mark) => marks.includes(mark));
    const span: Span = { text: node.text };
    if (ordered.length) span.marks = [...ordered];
    if (href) span.href = href;
    push(span);
  }

  return spans;
}

function hasWords(spans: Span[]): boolean {
  return spans.some((span) => span.text.trim().length > 0);
}

/** Everything inside a list item, or a quote, as lines of spans. */
function textLines(nodes: TiptapNode[] | undefined): Span[][] {
  const lines: Span[][] = [];
  for (const node of nodes ?? []) {
    if (node.type === "text" || node.type === "hardBreak") {
      lines.push(inlineSpans([node]));
    } else if (node.content && node.content.some((child) => child.type === "text" || child.type === "hardBreak")) {
      lines.push(inlineSpans(node.content));
    } else if (node.content) {
      lines.push(...textLines(node.content));
    }
  }
  return lines.filter(hasWords);
}

function joinLines(lines: Span[][]): Span[] {
  const joined: Span[] = [];
  lines.forEach((line, index) => {
    const spans = index === 0 ? line : [{ text: "\n" }, ...line];
    for (const span of spans) {
      const last = joined[joined.length - 1];
      if (last && sameMarks(last, span)) last.text += span.text;
      else joined.push({ ...span });
    }
  });
  return joined;
}

function listItems(list: TiptapNode): Span[][] {
  const items: Span[][] = [];
  for (const item of list.content ?? []) {
    const own: Span[][] = [];
    for (const child of item.content ?? []) {
      if (child.type === "bulletList" || child.type === "orderedList") {
        if (own.length) items.push(joinLines(own.splice(0)));
        items.push(...listItems(child));
      } else {
        own.push(...textLines([child]));
      }
    }
    if (own.length) items.push(joinLines(own));
  }
  return items.filter(hasWords);
}

function headingLevel(value: unknown): 2 | 3 {
  return Number(value) >= 3 ? 3 : 2;
}

function blocksFrom(node: TiptapNode): Block[] {
  switch (node.type) {
    case "paragraph": {
      const text = inlineSpans(node.content);
      return hasWords(text) ? [{ type: "paragraph", text }] : [];
    }
    case "heading": {
      const text = inlineSpans(node.content);
      return hasWords(text) ? [{ type: "heading", level: headingLevel(node.attrs?.level), text }] : [];
    }
    case "bulletList":
    case "orderedList": {
      const items = listItems(node);
      return items.length ? [{ type: "list", ordered: node.type === "orderedList", items }] : [];
    }
    case "blockquote":
      return textLines(node.content).map((text) => ({ type: "quote", text }));
    case "blogImage": {
      const id = String(node.attrs?.id ?? "");
      const alt = String(node.attrs?.alt ?? "").trim();
      const caption = String(node.attrs?.caption ?? "").trim();
      if (!id || !alt) return [];
      return [caption ? { type: "image", image: id, alt, caption } : { type: "image", image: id, alt }];
    }
    case "horizontalRule":
      return [{ type: "divider" }];
    default: {
      // Unknown blocks keep their words as paragraphs and lose the rest.
      return textLines(node.content ?? []).map((text) => ({ type: "paragraph", text }));
    }
  }
}

export function fromTiptap(root: TiptapNode): BlogDoc {
  return { version: 1, blocks: (root.content ?? []).flatMap(blocksFrom) };
}

function inlineNodes(spans: Span[]): TiptapNode[] {
  const nodes: TiptapNode[] = [];
  for (const span of spans) {
    const marks = (span.marks ?? []).map((mark) =>
      mark === "link" ? { type: "link", attrs: { href: span.href } } : { type: mark },
    );
    span.text.split("\n").forEach((part, index) => {
      if (index > 0) nodes.push({ type: "hardBreak" });
      if (part) nodes.push(marks.length ? { type: "text", text: part, marks } : { type: "text", text: part });
    });
  }
  return nodes;
}

function paragraph(spans: Span[]): TiptapNode {
  const content = inlineNodes(spans);
  return content.length ? { type: "paragraph", content } : { type: "paragraph" };
}

export function toTiptap(doc: BlogDoc, images: Record<string, ImageInfo> = {}): TiptapNode {
  const content: TiptapNode[] = doc.blocks.map((block): TiptapNode => {
    switch (block.type) {
      case "paragraph":
        return paragraph(block.text);
      case "heading":
        return { type: "heading", attrs: { level: block.level }, content: inlineNodes(block.text) };
      case "quote":
        return { type: "blockquote", content: [paragraph(block.text)] };
      case "list":
        return {
          type: block.ordered ? "orderedList" : "bulletList",
          content: block.items.map((item) => ({ type: "listItem", content: [paragraph(item)] })),
        };
      case "image":
        return {
          type: "blogImage",
          attrs: {
            id: block.image,
            src: images[block.image]?.url ?? "",
            alt: block.alt,
            caption: block.caption ?? "",
          },
        };
      case "divider":
        return { type: "horizontalRule" };
    }
  });
  return { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
}
