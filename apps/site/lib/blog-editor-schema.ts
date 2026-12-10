/**
 * What the back-office blog editor can hold (spec 20, FE-2).
 *
 * Tiptap's schema decides what survives a paste: anything with no node or
 * mark here (tables, colours, fonts, underline, code, images from elsewhere)
 * is reduced to its text by the editor itself. `fromTiptap` in
 * `lib/blog-content.ts` then turns what is left into the API's blocks.
 *
 * No React here, so `tests/blog-editor.test.ts` can run a paste through the
 * real schema with `generateJSON`.
 */

import { Node, mergeAttributes, type Extensions } from "@tiptap/core";
import Heading from "@tiptap/extension-heading";
import StarterKit from "@tiptap/starter-kit";

import { isSafeHref } from "@kuyash/api/blog-content";

/**
 * A photograph uploaded for the blog. It holds the upload's id; `src` is only
 * for showing it while editing. It parses only its own markup, so a picture
 * pasted from another site is dropped rather than hotlinked.
 */
export const BlogImageNode = Node.create({
  name: "blogImage",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      id: { default: "" },
      src: { default: "" },
      alt: { default: "" },
      caption: { default: "" },
    };
  },

  parseHTML() {
    return [
      {
        tag: "figure[data-blog-image]",
        getAttrs: (element) => {
          const image = (element as HTMLElement).querySelector("img");
          return {
            id: (element as HTMLElement).getAttribute("data-blog-image") ?? "",
            src: image?.getAttribute("src") ?? "",
            alt: image?.getAttribute("alt") ?? "",
            caption: (element as HTMLElement).querySelector("figcaption")?.textContent ?? "",
          };
        },
      },
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    const { id, src, alt, caption } = node.attrs as Record<string, string>;
    const figure = mergeAttributes(HTMLAttributes, { "data-blog-image": id });
    delete figure.id;
    delete figure.src;
    delete figure.alt;
    delete figure.caption;
    return caption
      ? ["figure", figure, ["img", { src, alt }], ["figcaption", {}, caption]]
      : ["figure", figure, ["img", { src, alt }]];
  },
});

/**
 * Headings 2 and 3 only: the title is the page's h1. A pasted h1 (Word's
 * "Heading 1") becomes a 2 and anything deeper a 3, rather than losing its
 * heading-ness altogether.
 */
const BlogHeading = Heading.extend({
  parseHTML() {
    return [
      { tag: "h1", attrs: { level: 2 } },
      { tag: "h2", attrs: { level: 2 } },
      { tag: "h3", attrs: { level: 3 } },
      { tag: "h4", attrs: { level: 3 } },
      { tag: "h5", attrs: { level: 3 } },
      { tag: "h6", attrs: { level: 3 } },
    ];
  },
}).configure({ levels: [2, 3] });

export const EDITOR_EXTENSIONS: Extensions = [
  BlogHeading,
  StarterKit.configure({
    heading: false,
    code: false,
    codeBlock: false,
    strike: false,
    underline: false,
    link: {
      openOnClick: false,
      autolink: true,
      defaultProtocol: "https",
      isAllowedUri: (url) => isSafeHref(url),
      HTMLAttributes: { rel: "noopener noreferrer", target: null },
    },
  }),
  BlogImageNode,
];
