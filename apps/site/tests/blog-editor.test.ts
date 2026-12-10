import { describe, expect, it } from "vitest";
import { generateJSON } from "@tiptap/core";

import { fromTiptap, type TiptapNode } from "@kuyash/api/blog-content";
import { EDITOR_EXTENSIONS } from "@kuyash/site-kit/lib/blog-editor-schema";

/**
 * Pasting into the blog editor (spec 20, FE-2). Text copied from Word,
 * Google Docs or a web page keeps headings, bold, italic, links and lists;
 * everything else becomes plain text. This runs the paste through the
 * editor's real schema, then through the conversion the form saves.
 */

const paste = (html: string) =>
  fromTiptap(generateJSON(html, EDITOR_EXTENSIONS) as TiptapNode);

describe("pasting into the editor", () => {
  it("keeps what the format allows", () => {
    const result = paste(
      `<h1>Big title</h1>
       <h2>Section</h2>
       <p>Some <b>bold</b>, <i>italic</i> and <a href="https://example.org">a link</a>.</p>
       <ul><li>One</li><li>Two</li></ul>
       <blockquote><p>Quoted.</p></blockquote>
       <hr>`,
    );
    expect(result.blocks).toEqual([
      { type: "heading", level: 2, text: [{ text: "Big title" }] },
      { type: "heading", level: 2, text: [{ text: "Section" }] },
      {
        type: "paragraph",
        text: [
          { text: "Some " },
          { text: "bold", marks: ["bold"] },
          { text: ", " },
          { text: "italic", marks: ["italic"] },
          { text: " and " },
          { text: "a link", marks: ["link"], href: "https://example.org" },
          { text: "." },
        ],
      },
      { type: "list", ordered: false, items: [[{ text: "One" }], [{ text: "Two" }]] },
      { type: "quote", text: [{ text: "Quoted." }] },
      { type: "divider" },
    ]);
  });

  it("drops scripts, styles, colours, tables' markup and outside pictures", () => {
    const result = paste(
      `<p style="color:red"><span style="font-size:40px"><u>Styled</u></span></p>
       <script>alert(1)</script>
       <img src="https://elsewhere.example/x.png" alt="hotlink">
       <table><tr><td>Cell</td></tr></table>
       <p><a href="javascript:alert(1)">bad link</a> <code>code</code> <s>struck</s></p>`,
    );
    expect(result.blocks).toEqual([
      { type: "paragraph", text: [{ text: "Styled" }] },
      { type: "paragraph", text: [{ text: "Cell" }] },
      { type: "paragraph", text: [{ text: "bad link code struck" }] },
    ]);
    expect(JSON.stringify(result)).not.toMatch(/script|style|elsewhere|javascript/);
  });

  it("keeps a picture copied from this editor", () => {
    const result = paste(
      `<figure data-blog-image="img-1"><img src="https://api.example.invalid/m/a.png" alt="Maize"><figcaption>June</figcaption></figure>`,
    );
    expect(result.blocks).toEqual([{ type: "image", image: "img-1", alt: "Maize", caption: "June" }]);
  });
});
