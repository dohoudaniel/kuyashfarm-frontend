import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ExternalLink, Pencil, Trash2, X } from "lucide-react";

import { IconButton } from "@/components/ui";

/**
 * IconButton (BF-4, `product-docs/16_FINDINGS_SPEC.md`): an icon-only
 * button with a required accessible name and a 44 px target. It replaces
 * the back office's hand-made icon-only buttons.
 */

describe("IconButton", () => {
  it("is a button named by its label, with the icon hidden from assistive technology", async () => {
    const onClick = vi.fn();
    const { container } = render(<IconButton icon={Pencil} label="Edit Vegetables" onClick={onClick} />);
    const button = screen.getByRole("button", { name: "Edit Vegetables" });
    expect(button).toHaveAttribute("type", "button");
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("requires a label: an icon alone has no name", () => {
    // @ts-expect-error label is required
    render(<IconButton icon={Pencil} />);
    expect(screen.getByRole("button")).toBeInTheDocument();
  });

  it("gives a 44 px target", () => {
    render(<IconButton icon={X} label="Close" />);
    expect(screen.getByRole("button", { name: "Close" })).toHaveClass("min-h-11", "min-w-11");
  });

  it("turns to the danger tone on hover for a destructive act", () => {
    render(
      <>
        <IconButton icon={Trash2} label="Delete Eggs" tone="danger" />
        <IconButton icon={Pencil} label="Edit Eggs" />
      </>,
    );
    expect(screen.getByRole("button", { name: "Delete Eggs" })).toHaveClass("hover:text-tone-danger");
    expect(screen.getByRole("button", { name: "Edit Eggs" })).not.toHaveClass("hover:text-tone-danger");
  });

  it("passes disabled, title and aria-expanded through", async () => {
    const onClick = vi.fn();
    render(
      <IconButton icon={Trash2} label="Delete" disabled title="In use" aria-expanded={false} onClick={onClick} />,
    );
    const button = screen.getByRole("button", { name: "Delete" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("title", "In use");
    expect(button).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("draws a larger icon at size md", () => {
    const { container } = render(<IconButton icon={X} label="Close" size="md" />);
    expect(container.querySelector("svg")).toHaveClass("h-5", "w-5");
  });

  it("is a link with href, opening a new tab safely when asked", () => {
    render(
      <>
        <IconButton icon={ExternalLink} label="Open the page" href="/services/poultry" newTab />
        <IconButton icon={ExternalLink} label="Same tab" href="/blog/a-post" />
      </>,
    );
    const link = screen.getByRole("link", { name: "Open the page" });
    expect(link).toHaveAttribute("href", "/services/poultry");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).toHaveClass("min-h-11", "min-w-11");
    expect(screen.getByRole("link", { name: "Same tab" })).not.toHaveAttribute("target");
  });
});
