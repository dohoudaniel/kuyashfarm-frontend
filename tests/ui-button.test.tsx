import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Button } from "@/components/ui";
import { cx } from "@/components/ui/cx";

/**
 * Button (DS-5) and the class merge the component set relies on.
 *
 * tailwind-merge does not know the design system's text sizes, so out of the
 * box it reads `text-caption` and `text-label` as two text colours and drops
 * the size. `cx` teaches it the DS-1 scale.
 */

describe("cx", () => {
  it("keeps a DS-1 text size next to a colour role", () => {
    expect(cx("text-caption", "text-label")).toBe("text-caption text-label");
    expect(cx("text-small text-tone-success")).toBe("text-small text-tone-success");
  });

  it("still lets a later size or radius win", () => {
    expect(cx("text-small", "text-lead")).toBe("text-lead");
    expect(cx("rounded-input", "rounded-pill")).toBe("rounded-pill");
    expect(cx("py-section", "py-4")).toBe("py-4");
  });
});

describe("Button", () => {
  it.each(["primary", "secondary", "quiet", "destructive"] as const)("renders the %s variant", (variant) => {
    render(<Button variant={variant}>Save</Button>);
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it("uses the action token for primary and the danger tone for destructive", () => {
    render(
      <>
        <Button>Primary</Button>
        <Button variant="destructive">Delete</Button>
        <Button onDark>On dark</Button>
      </>,
    );
    expect(screen.getByRole("button", { name: "Primary" })).toHaveClass("bg-action", "text-white");
    expect(screen.getByRole("button", { name: "Delete" })).toHaveClass("bg-tone-danger");
    expect(screen.getByRole("button", { name: "On dark" })).toHaveClass("bg-action-on-dark", "text-ink");
  });

  it("has a danger outline: danger border and text on white (BF-4)", () => {
    render(<Button variant="danger-outline">Deactivate account</Button>);
    const button = screen.getByRole("button", { name: "Deactivate account" });
    expect(button).toHaveClass("border", "border-tone-danger", "bg-white", "text-tone-danger", "hover:bg-tone-danger-bg");
    expect(button.className).toMatch(/\bmin-h-11\b/);
    expect(button).toHaveClass("min-w-11");
  });

  it("says whether the panel it opens is open", () => {
    render(
      <>
        <Button aria-expanded>Open</Button>
        <Button aria-expanded={false}>Closed</Button>
        <Button>Plain</Button>
      </>,
    );
    expect(screen.getByRole("button", { name: "Open" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "Closed" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("button", { name: "Plain" })).not.toHaveAttribute("aria-expanded");
  });

  it.each(["sm", "md", "lg"] as const)("gives the %s size a 44 px minimum target", (size) => {
    render(<Button size={size}>Go</Button>);
    const button = screen.getByRole("button", { name: "Go" });
    expect(button.className).toMatch(/\bmin-h-1[12]\b/);
    expect(button).toHaveClass("min-w-11");
  });

  it("is disabled while loading, and says so", async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Place order
      </Button>,
    );
    const button = screen.getByRole("button", { name: /Place order/ });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("honours disabled", () => {
    render(<Button disabled>Nope</Button>);
    expect(screen.getByRole("button", { name: "Nope" })).toBeDisabled();
  });

  it("renders as a link when given href, and opens external links in a new tab", () => {
    render(
      <>
        <Button href="/contact">Contact</Button>
        <Button href="https://example.com" external>
          Elsewhere
        </Button>
      </>,
    );
    expect(screen.getByRole("link", { name: "Contact" })).toHaveAttribute("href", "/contact");
    const external = screen.getByRole("link", { name: "Elsewhere" });
    expect(external).toHaveAttribute("target", "_blank");
    expect(external).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("keeps the older variants its callers use", () => {
    render(
      <>
        <Button variant="gold">Gold</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="ghost">Ghost</Button>
      </>,
    );
    expect(screen.getByRole("button", { name: "Gold" })).toHaveClass("bg-gold");
    expect(screen.getByRole("button", { name: "Outline" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ghost" })).toBeInTheDocument();
  });

  it("defaults to type=button so it never submits a form by accident", () => {
    render(<Button>Plain</Button>);
    expect(screen.getByRole("button", { name: "Plain" })).toHaveAttribute("type", "button");
  });
});
