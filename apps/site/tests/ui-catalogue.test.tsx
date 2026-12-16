import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { Card, Price, ProductCard, StockBadge } from "@kuyash/ui";
import { formatPrice } from "@kuyash/ui/utils";

/**
 * Card, ProductCard, Price and StockBadge (DS-5).
 */

describe("Card", () => {
  it("is a plain surface by default", () => {
    render(<Card>Plain</Card>);
    const card = screen.getByText("Plain");
    expect(card).toHaveClass("rounded-card", "bg-white");
  });

  it("can sit on cream", () => {
    render(<Card surface="cream">Cream</Card>);
    expect(screen.getByText("Cream")).toHaveClass("bg-cream");
  });

  it("is one link when interactive", () => {
    render(
      <Card href="/academy">
        <h3>Academy</h3>
        <p>Courses for farmers</p>
      </Card>,
    );
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/academy");
    expect(link).toHaveTextContent("Academy");
    expect(link).toHaveTextContent("Courses for farmers");
  });
});

describe("Price", () => {
  it("formats naira with formatPrice", () => {
    render(<Price amount="7500.00" />);
    expect(screen.getByText(formatPrice("7500.00"))).toBeInTheDocument();
  });

  it("shows a was price as a deletion, and a per-unit suffix", () => {
    const { container } = render(<Price amount="7500.00" was="9000.00" unit="per crate" />);
    const del = container.querySelector("del");
    expect(del).toHaveTextContent(formatPrice("9000.00"));
    expect(container).toHaveTextContent(/was/i);
    expect(screen.getByText("per crate")).toBeInTheDocument();
  });
});

describe("StockBadge", () => {
  it.each([
    ["IN_STOCK", "In stock", "success"],
    ["LOW_STOCK", "Low stock", "warning"],
    ["OUT_OF_STOCK", "Sold out", "danger"],
  ] as const)("%s reads %s in the %s tone", (status, label, tone) => {
    render(<StockBadge status={status} available={0} />);
    const badge = screen.getByText(label);
    expect(badge).toHaveClass(`text-tone-${tone}`, `bg-tone-${tone}-bg`, "text-caption");
  });

  it("still counts down low stock", () => {
    render(<StockBadge status="LOW_STOCK" available={3} />);
    expect(screen.getByText("Only 3 left")).toBeInTheDocument();
  });

  it("can hide the count", () => {
    render(<StockBadge status="LOW_STOCK" available={3} showQuantity={false} />);
    expect(screen.getByText("Low stock")).toBeInTheDocument();
  });
});

describe("ProductCard", () => {
  const product = {
    name: "Brown eggs",
    slug: "brown-eggs",
    category_slug: "eggs",
    unit: "per crate",
    unit_price: "4500.00",
    primary_image: "/images/stock/brown-eggs.webp",
    stock_status: "IN_STOCK" as const,
    available_stock: 40,
  };

  it("links the name to the product page and shows price and stock", () => {
    render(<ProductCard product={product} />);
    expect(screen.getByRole("link", { name: "Brown eggs" })).toHaveAttribute("href", "/shop/eggs/brown-eggs");
    expect(screen.getByText(formatPrice("4500.00"))).toBeInTheDocument();
    expect(screen.getByText("per crate")).toBeInTheDocument();
    expect(screen.getByText("In stock")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Brown eggs" })).toBeInTheDocument();
  });

  it("names its placeholder when there is no photo", () => {
    render(<ProductCard product={{ ...product, primary_image: null }} />);
    expect(screen.getByRole("img", { name: /No photo of Brown eggs/ })).toBeInTheDocument();
  });

  it("has a slot for the add-to-cart control", () => {
    render(<ProductCard product={product} action={<button type="button">Add to cart</button>} />);
    expect(screen.getByRole("button", { name: "Add to cart" })).toBeInTheDocument();
  });

  it("keeps the price beside the action however long the unit is (P8-A-3)", () => {
    // jsdom has no layout, so this pins the rule rather than the pixels (the
    // audit spec measures them): the row never wraps, the action keeps its
    // width, and a long unit wraps inside the price, under the amount.
    render(
      <ProductCard
        product={{ ...product, unit: "per bunch of twelve" }}
        action={<button type="button">Add to cart</button>}
      />,
    );
    const action = screen.getByRole("button", { name: "Add to cart" }).parentElement!;
    const row = action.parentElement!;
    const price = action.previousElementSibling!;
    expect(price).toHaveTextContent("per bunch of twelve");
    expect(row).not.toHaveClass("flex-wrap");
    expect(row).toHaveClass("flex");
    expect(action).toHaveClass("shrink-0");
    expect(price).toHaveClass("min-w-0", "flex-wrap");
  });
});
