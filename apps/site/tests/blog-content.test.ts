import { describe, expect, it } from "vitest";

import {
  type BlogDoc,
  type TiptapNode,
  fromPlainText,
  fromTiptap,
  isSafeHref,
  readMinutes,
  toTiptap,
} from "@kuyash/api/blog-content";

/**
 * The blog's content format (spec 20).
 *
 * The editor (Tiptap) keeps its own document; `fromTiptap` turns it into the
 * checked blocks the API stores, and `toTiptap` turns them back. Whatever the
 * editor holds — pasted Word markup, nested lists, a stray h1 — must come out
 * as something the server accepts, never as HTML.
 */

const doc = (...blocks: BlogDoc["blocks"]): BlogDoc => ({ version: 1, blocks });
const t = (text: string, marks?: TiptapNode["marks"]): TiptapNode =>
  marks ? { type: "text", text, marks } : { type: "text", text };
const p = (...content: TiptapNode[]): TiptapNode => ({ type: "paragraph", content });
const root = (...content: TiptapNode[]): TiptapNode => ({ type: "doc", content });

describe("isSafeHref", () => {
  it.each(["https://example.org", "mailto:a@b.test", "tel:+234 800", "/academy", "/"])(
    "accepts %s",
    (href) => expect(isSafeHref(href)).toBe(true),
  );

  it.each([
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    " javascript:alert(1)",
    "//evil.example",
    "http://plain.example",
    "data:text/html,x",
    "",
    "academy",
  ])("refuses %s", (href) => expect(isSafeHref(href)).toBe(false));
});

describe("fromTiptap", () => {
  it("keeps bold, italic and safe links as spans", () => {
    const result = fromTiptap(
      root(
        p(
          t("Healthy soil holds "),
          t("twice", [{ type: "bold" }]),
          t(" the water. "),
          t("Book", [{ type: "link", attrs: { href: "/academy" } }]),
        ),
      ),
    );
    expect(result).toEqual(
      doc({
        type: "paragraph",
        text: [
          { text: "Healthy soil holds " },
          { text: "twice", marks: ["bold"] },
          { text: " the water. " },
          { text: "Book", marks: ["link"], href: "/academy" },
        ],
      }),
    );
  });

  it("drops an unsafe link but keeps its words", () => {
    const result = fromTiptap(
      root(p(t("click", [{ type: "link", attrs: { href: "javascript:alert(1)" } }]))),
    );
    expect(result).toEqual(doc({ type: "paragraph", text: [{ text: "click" }] }));
  });

  it("drops marks the format does not have", () => {
    const result = fromTiptap(root(p(t("x", [{ type: "underline" }, { type: "italic" }]))));
    expect(result).toEqual(doc({ type: "paragraph", text: [{ text: "x", marks: ["italic"] }] }));
  });

  it("merges neighbouring spans with the same marks", () => {
    const result = fromTiptap(root(p(t("a"), t("b"), t("c", [{ type: "bold" }]))));
    expect(result.blocks[0]).toEqual({
      type: "paragraph",
      text: [{ text: "ab" }, { text: "c", marks: ["bold"] }],
    });
  });

  it("turns a line break into a newline", () => {
    const result = fromTiptap(root(p(t("one"), { type: "hardBreak" }, t("two"))));
    expect(result.blocks[0]).toEqual({ type: "paragraph", text: [{ text: "one\ntwo" }] });
  });

  it("keeps headings at level 2 or 3 only", () => {
    const result = fromTiptap(
      root(
        { type: "heading", attrs: { level: 1 }, content: [t("A")] },
        { type: "heading", attrs: { level: 3 }, content: [t("B")] },
        { type: "heading", attrs: { level: 5 }, content: [t("C")] },
      ),
    );
    expect(result.blocks.map((block) => (block.type === "heading" ? block.level : 0))).toEqual([
      2, 3, 3,
    ]);
  });

  it("flattens nested lists into one level", () => {
    const item = (...content: TiptapNode[]): TiptapNode => ({ type: "listItem", content });
    const result = fromTiptap(
      root({
        type: "bulletList",
        content: [
          item(p(t("One")), { type: "orderedList", content: [item(p(t("One a")))] }),
          item(p(t("Two")), p(t("more"))),
        ],
      }),
    );
    expect(result).toEqual(
      doc({
        type: "list",
        ordered: false,
        items: [[{ text: "One" }], [{ text: "One a" }], [{ text: "Two\nmore" }]],
      }),
    );
  });

  it("turns each paragraph of a quote into a quote block", () => {
    const result = fromTiptap(
      root({ type: "blockquote", content: [p(t("Feed the soil.")), p(t("Not the plant."))] }),
    );
    expect(result).toEqual(
      doc(
        { type: "quote", text: [{ text: "Feed the soil." }] },
        { type: "quote", text: [{ text: "Not the plant." }] },
      ),
    );
  });

  it("keeps images with an id and alt text, and dividers", () => {
    const result = fromTiptap(
      root(
        { type: "blogImage", attrs: { id: "img-1", src: "https://x/a.png", alt: "Maize", caption: "June" } },
        { type: "blogImage", attrs: { id: "img-2", src: "https://x/b.png", alt: "Rows", caption: "" } },
        { type: "blogImage", attrs: { id: "", src: "https://x/c.png", alt: "No id", caption: "" } },
        { type: "blogImage", attrs: { id: "img-3", src: "https://x/d.png", alt: " ", caption: "" } },
        { type: "horizontalRule" },
      ),
    );
    expect(result).toEqual(
      doc(
        { type: "image", image: "img-1", alt: "Maize", caption: "June" },
        { type: "image", image: "img-2", alt: "Rows" },
        { type: "divider" },
      ),
    );
  });

  it("drops empty paragraphs and turns unknown blocks into paragraphs", () => {
    const result = fromTiptap(
      root(p(), p(t("  ")), { type: "codeBlock", content: [t("x = 1")] }, { type: "table" }),
    );
    expect(result).toEqual(doc({ type: "paragraph", text: [{ text: "x = 1" }] }));
  });
});

describe("toTiptap and back", () => {
  it("round-trips every block type", () => {
    const original = doc(
      { type: "heading", level: 2, text: [{ text: "Soil" }] },
      {
        type: "paragraph",
        text: [
          { text: "Plain, " },
          { text: "bold", marks: ["bold"] },
          { text: " and " },
          { text: "both", marks: ["bold", "italic"] },
          { text: " then " },
          { text: "a link", marks: ["link"], href: "https://example.org" },
          { text: "\nnext line" },
        ],
      },
      { type: "list", ordered: true, items: [[{ text: "Dig" }], [{ text: "Plant" }]] },
      { type: "quote", text: [{ text: "Feed the soil." }] },
      { type: "image", image: "img-1", alt: "Maize", caption: "June" },
      { type: "divider" },
    );
    const images = { "img-1": { url: "https://x/a.png", width: 120, height: 80 } };
    expect(fromTiptap(toTiptap(original, images))).toEqual(original);
  });
});

describe("fromPlainText", () => {
  it("makes one paragraph per blank-line-separated part", () => {
    expect(fromPlainText("First.\n\n  Second\nline.\n\n\n\nThird.")).toEqual(
      doc(
        { type: "paragraph", text: [{ text: "First." }] },
        { type: "paragraph", text: [{ text: "Second\nline." }] },
        { type: "paragraph", text: [{ text: "Third." }] },
      ),
    );
  });
});

describe("readMinutes", () => {
  it("counts 200 words a minute, rounded up, at least one", () => {
    const words = (n: number) => doc({ type: "paragraph", text: [{ text: Array(n).fill("w").join(" ") }] });
    expect(readMinutes(doc())).toBe(1);
    expect(readMinutes(words(200))).toBe(1);
    expect(readMinutes(words(201))).toBe(2);
    expect(readMinutes(words(1000))).toBe(5);
  });
});
