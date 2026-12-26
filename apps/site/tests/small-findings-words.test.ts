/**
 * Promises nobody keeps, boxes that make an iPhone zoom, and the focus
 * outline: read from the source, because a test page has no styles (A4).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..", "..", "..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

describe("what the pages promise", () => {
  it("does not promise a certificate by email (UX-21; owner: built later)", () => {
    expect(read("apps/site/app/academy/registrations/[reference]/RegistrationClient.tsx")).not.toMatch(/certificate follows/i);
  });
  it("does not offer to introduce a team the About page has not got (UX-20)", () => {
    expect(read("apps/site/components/story/OurPeople.tsx")).not.toMatch(/meet our team/i);
  });
  it("does not say somebody was told of a crash when nothing may have been sent", () => {
    expect(read("apps/site/app/error.tsx")).not.toMatch(/has been notified/i);
  });
});

describe("text boxes", () => {
  // Under 16 px, an iPhone zooms the whole page when the box is tapped.
  it.each([
    "apps/site/components/auth/AuthShell.tsx",
    "apps/site/app/blog/BlogClient.tsx",
    "apps/site/app/blog/BlogNewsletter.tsx",
    "apps/site/app/contact/page.tsx",
    "apps/site/components/account/BusinessDetailsSection.tsx",
  ])("are 16 px in %s (UX-18)", (path) => {
    const boxes = read(path).match(/<(?:input|select|textarea)\b[\s\S]*?className=(?:"[^"]*"|\{`[^`]*`\})/g) ?? [];
    const small = boxes.filter((box) => !/type="(?:checkbox|radio)"/.test(box) && /\btext-(?:xs|sm|small|caption)\b/.test(box));
    expect(boxes.length).toBeGreaterThan(0);
    expect(small).toEqual([]);
  });
  it("have a name in the blog search (UX-19)", () => {
    expect(read("apps/site/app/blog/BlogClient.tsx")).toMatch(/<input[^>]*?aria-label="Search articles"/);
  });
});

describe("the focus outline (UX-16, UX-17)", () => {
  const css = read("packages/theme/globals.css");
  const rule = css.match(/:where\(a, button, input[^{]*\{([^}]*)\}/g)!.join("\n");
  it("is the brand green with a white ring, so one of the two shows on any ground", () => {
    expect(rule).not.toContain("--accent-green");
    expect(rule).toContain("var(--brand)");
    expect(rule).toMatch(/box-shadow: 0 0 0 2px #fff/);
  });
  it("leaves the corners of what is focused alone", () => {
    expect(rule).not.toContain("border-radius");
  });
});
