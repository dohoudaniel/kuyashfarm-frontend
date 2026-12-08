import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import NotFound from "@/app/not-found";
import { useIsNotFound } from "@/components/layout/NotFoundSignal";

/**
 * The 404 page (HN-9): one `main`, one `h1`, the solid header with nothing
 * marked current (D-28), links to the shop and home, sentence case.
 *
 * "Page not found" stays on the page: `e2e/design-routes.spec.ts` and
 * `e2e/links.spec.ts` look for it to tell a 404 from a real page.
 */

function HeaderProbe() {
  return <p>{useIsNotFound() ? "header knows" : "header does not know"}</p>;
}

describe("the 404 page", () => {
  it("has one main and one h1", () => {
    render(<NotFound />);
    expect(document.querySelectorAll("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("says page not found", () => {
    render(<NotFound />);
    expect(screen.getByText(/page not found/i)).toBeInTheDocument();
  });

  it("links to the shop and home", () => {
    render(<NotFound />);
    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(hrefs).toContain("/categories");
    expect(hrefs).toContain("/");
  });

  it("writes its headings and links in sentence case", () => {
    render(<NotFound />);
    const texts = [
      ...screen.getAllByRole("link"),
      ...screen.getAllByRole("heading"),
    ].map((el) => el.textContent?.trim() ?? "");
    for (const text of texts) {
      // No word after the first starts with a capital ("Back to Home").
      expect(text.split(/\s+/).slice(1).filter((word) => /^[A-Z][a-z]/.test(word)), text).toEqual([]);
    }
  });

  it("tells the header it is a 404, so it stays solid and marks nothing", () => {
    render(
      <>
        <HeaderProbe />
        <NotFound />
      </>,
    );
    expect(screen.getByText("header knows")).toBeInTheDocument();
  });
});
