import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PackageOpen } from "lucide-react";

import { Breadcrumb, EmptyState, SectionHeader } from "@/components/ui";

/**
 * SectionHeader, Breadcrumb and EmptyState (DS-5).
 */

describe("SectionHeader", () => {
  it("renders eyebrow, an h2, lead and action on light", () => {
    render(
      <SectionHeader
        eyebrow="From the farm"
        title="Fresh this week"
        lead="Picked on Monday."
        action={<a href="/categories">Shop all</a>}
      />,
    );
    expect(screen.getByRole("heading", { level: 2, name: "Fresh this week" })).toHaveClass("font-serif", "text-ink");
    expect(screen.getByText("From the farm")).toHaveClass("eyebrow", "text-label");
    expect(screen.getByText("Picked on Monday.")).toHaveClass("text-body");
    expect(screen.getByRole("link", { name: "Shop all" })).toBeInTheDocument();
  });

  it("switches to the dark-surface roles", () => {
    render(<SectionHeader onDark eyebrow="Academy" title="Learn with us" lead="Short courses." />);
    expect(screen.getByRole("heading", { level: 2 })).toHaveClass("text-white");
    expect(screen.getByText("Academy")).toHaveClass("eyebrow", "text-on-dark-label");
    expect(screen.getByText("Short courses.")).toHaveClass("text-on-dark-body");
  });

  it("can be the page's h1", () => {
    render(<SectionHeader as="h1" title="Your orders" />);
    expect(screen.getByRole("heading", { level: 1, name: "Your orders" })).toBeInTheDocument();
  });
});

describe("Breadcrumb", () => {
  const items = [
    { label: "Home", href: "/" },
    { label: "Shop", href: "/categories" },
    { label: "Brown eggs" },
  ];

  it("is a labelled nav with the current page marked", () => {
    render(<Breadcrumb items={items} />);
    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(nav.querySelector("ol")).not.toBeNull();
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Shop" })).toHaveAttribute("href", "/categories");
    const current = screen.getByText("Brown eggs");
    expect(current).toHaveAttribute("aria-current", "page");
    expect(current.closest("a")).toBeNull();
  });

  it("marks only the last item, even if it has an href", () => {
    render(<Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Blog", href: "/blog" }]} />);
    expect(screen.getByText("Blog")).toHaveAttribute("aria-current", "page");
    expect(screen.getByText("Home")).not.toHaveAttribute("aria-current");
  });
});

describe("EmptyState", () => {
  it("says what is empty and links to a next step", () => {
    render(
      <EmptyState
        icon={PackageOpen}
        title="You have no orders yet."
        description="Orders you place appear here."
        action={{ label: "Browse the shop", href: "/categories" }}
      />,
    );
    expect(screen.getByText("You have no orders yet.")).toBeInTheDocument();
    expect(screen.getByText("Orders you place appear here.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse the shop" })).toHaveAttribute("href", "/categories");
  });

  it("can offer an action instead of a link", async () => {
    const onClick = vi.fn();
    render(<EmptyState title="No results." action={{ label: "Clear filters", onClick }} />);
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(onClick).toHaveBeenCalled();
  });
});
