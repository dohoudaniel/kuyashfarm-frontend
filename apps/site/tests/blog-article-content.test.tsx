import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { render, screen } from "@testing-library/react";

import { BlogContent } from "@kuyash/site-kit/blog/BlogContent";
import type { PublicBlogDoc } from "@kuyash/api/blog-content";

/**
 * The article shows a post's blocks with one React component each (spec 20,
 * FE-1). Text is always a React text node: nothing the back office writes is
 * ever parsed as markup on the public site.
 */

const content: PublicBlogDoc = {
  version: 1,
  blocks: [
    { type: "heading", level: 2, text: [{ text: "Why soil comes first" }] },
    { type: "heading", level: 3, text: [{ text: "Compost" }] },
    {
      type: "paragraph",
      text: [
        { text: "Healthy soil holds " },
        { text: "twice", marks: ["bold"] },
        { text: " the water, " },
        { text: "really", marks: ["italic"] },
        { text: ". " },
        { text: "Book a class", marks: ["link"], href: "/academy" },
        { text: " or " },
        { text: "read more", marks: ["link"], href: "https://example.org/soil" },
        { text: "\nNew line." },
      ],
    },
    { type: "list", ordered: false, items: [[{ text: "Compost" }], [{ text: "Cover crops" }]] },
    { type: "list", ordered: true, items: [[{ text: "Dig" }]] },
    { type: "quote", text: [{ text: "Feed the soil, not the plant." }] },
    {
      type: "image",
      image: "img-1",
      alt: "Maize rows at Uke Karu",
      caption: "Our maize in June.",
      url: "https://api.example.invalid/media/blog/body/maize.png",
      width: 1200,
      height: 800,
    },
    { type: "divider" },
  ],
};

describe("BlogContent", () => {
  it("shows each block as its element", () => {
    const { container } = render(<BlogContent content={content} />);

    expect(screen.getByRole("heading", { level: 2, name: "Why soil comes first" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 3, name: "Compost" })).toBeTruthy();
    expect(container.querySelector("strong")?.textContent).toBe("twice");
    expect(container.querySelector("em")?.textContent).toBe("really");
    expect(container.querySelector("ul")?.querySelectorAll("li")).toHaveLength(2);
    expect(container.querySelector("ol")?.querySelectorAll("li")).toHaveLength(1);
    expect(container.querySelector("blockquote")?.textContent).toBe("Feed the soil, not the plant.");
    expect(container.querySelector("hr")).toBeTruthy();
    expect(container.querySelector("p br")).toBeTruthy();
  });

  it("links inside the site in the same tab, and outside in a new one", () => {
    render(<BlogContent content={content} />);

    const inside = screen.getByRole("link", { name: "Book a class" });
    expect(inside.getAttribute("href")).toBe("/academy");
    expect(inside.getAttribute("target")).toBeNull();

    const outside = screen.getByRole("link", { name: /read more/ });
    expect(outside.getAttribute("href")).toBe("https://example.org/soil");
    expect(outside.getAttribute("target")).toBe("_blank");
    expect(outside.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("shows a picture with its alt text and caption", () => {
    const { container } = render(<BlogContent content={content} />);

    const image = screen.getByRole("img", { name: "Maize rows at Uke Karu" });
    expect(image).toBeTruthy();
    expect(container.querySelector("figcaption")?.textContent).toBe("Our maize in June.");
  });

  it("shows an unsafe link that somehow arrives as plain text", () => {
    render(
      <BlogContent
        content={{
          version: 1,
          blocks: [
            {
              type: "paragraph",
              text: [{ text: "click me", marks: ["link"], href: "javascript:alert(1)" }],
            },
          ],
        }}
      />,
    );

    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("click me")).toBeTruthy();
  });

  it("shows markup in the text as text", () => {
    const { container } = render(
      <BlogContent
        content={{
          version: 1,
          blocks: [{ type: "paragraph", text: [{ text: "<img src=x onerror=alert(1)>" }] }],
        }}
      />,
    );

    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeTruthy();
  });
});

/**
 * `next.config.ts` allows inline scripts on the stated grounds that nothing
 * here renders stored markup. This keeps that true: it reads the source tree,
 * because the failure is a line existing, which a mock cannot see.
 */
describe("no stored markup is rendered anywhere", () => {
  it("has no dangerouslySetInnerHTML in app, components or lib", () => {
    const root = process.cwd();
    const found: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        const path = join(dir, entry);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(tsx?|jsx?|mjs)$/.test(entry)) {
          const text = readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
          if (text.includes("dangerouslySetInnerHTML")) found.push(relative(root, path));
        }
      }
    };
    for (const dir of ["app", "components", "lib", "../../packages/api", "../../packages/auth", "../../packages/theme", "../../packages/ui", "../../packages/site-kit", "../../packages/backoffice"]) walk(join(root, dir));

    expect(found).toEqual([]);
  });
});
