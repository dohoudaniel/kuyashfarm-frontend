import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

const pathname = vi.hoisted(() => ({ value: "/nowhere" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.value }));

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
  afterEach(() => {
    pathname.value = "/nowhere";
  });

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

  it("offers ways on: what we grow, what we are building, the academy and contact (SP-10)", () => {
    render(<NotFound />);
    const nav = screen.getByRole("navigation", { name: /other places to look/i });
    const links = within(nav).getAllByRole("link").map((link) => [link.textContent?.trim(), link.getAttribute("href")]);
    expect(links).toEqual([
      ["Our services", "/#services"],
      ["What we are building", "/projects"],
      ["Academy", "/academy"],
      ["Contact us", "/contact"],
    ]);
  });

  it("under /services/ it points to the list of divisions (SP-10)", () => {
    pathname.value = "/services/fishfarming";
    render(<NotFound />);
    expect(screen.getByText(/every division we run is listed under what we grow/i)).toBeInTheDocument();
    expect(screen.queryByText(/every project is listed/i)).not.toBeInTheDocument();
  });

  it("under /projects/ it points to the list of projects (SP-10)", () => {
    pathname.value = "/projects/water";
    render(<NotFound />);
    expect(screen.getByText(/every project is listed under what we are building/i)).toBeInTheDocument();
  });

  it("elsewhere it gives no section hint (SP-10)", () => {
    render(<NotFound />);
    expect(screen.queryByText(/is listed under/i)).not.toBeInTheDocument();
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
