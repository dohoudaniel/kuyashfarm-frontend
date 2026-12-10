import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import DesignSystemPage, { metadata } from "@/app/design-system/page";
import { contrast, cssTokens } from "@/lib/contrast";

/**
 * The style page, /design-system (DS-6).
 *
 * It shows every DS-5 component and every token for review in the browser,
 * and it must stay out of search: noindex, no share card, no sitemap entry,
 * and no link from anywhere on the site.
 */

const ROOT = join(__dirname, "..");

const COMPONENTS = [
  "Button",
  "Field",
  "Input",
  "Select",
  "Textarea",
  "Card",
  "ProductCard",
  "Price",
  "StockBadge",
  "StatusPill",
  "SectionHeader",
  "Breadcrumb",
  "ConfirmDialog",
  "EmptyState",
  "Toast",
  "Input with a ref",
  "IconButton",
  "FileInput",
  "Tabs",
];

describe("the style page", () => {
  it("puts the wide colour table in a named region a keyboard can scroll (VR-2)", () => {
    render(<DesignSystemPage />);
    const region = screen.getByRole("region", { name: "Colour roles and their contrast" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(region.querySelector("table")).not.toBeNull();
  });

  it.each(COMPONENTS)("shows %s", (name) => {
    render(<DesignSystemPage />);
    expect(screen.getByRole("heading", { name })).toBeInTheDocument();
  });

  it("shows an Input focused through its ref (BF-4)", async () => {
    render(<DesignSystemPage />);
    await userEvent.click(screen.getByRole("button", { name: "Focus the field" }));
    expect(screen.getByRole("textbox", { name: "Counted how many?" })).toHaveFocus();
  });

  it("shows the danger outline button among the variants (BF-4)", () => {
    render(<DesignSystemPage />);
    expect(screen.getAllByRole("button", { name: "Small danger-outline" }).length).toBeGreaterThan(0);
  });

  it("shows icon buttons, each with a name (BF-4)", () => {
    render(<DesignSystemPage />);
    for (const name of ["Edit specimen", "Delete specimen", "Close specimen", "Move specimen up"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
    expect(screen.getByRole("button", { name: "Move specimen up" })).toBeDisabled();
    expect(screen.getByRole("link", { name: "Open the specimen page" })).toHaveAttribute("target", "_blank");
  });

  it("shows a file input naming the file chosen (BF-4)", async () => {
    render(<DesignSystemPage />);
    const input = screen.getByLabelText("Choose a photograph", { selector: "#specimen-file" });
    expect(screen.getAllByText("No file chosen").length).toBeGreaterThan(0);
    await userEvent.upload(input, new File([new Uint8Array(4)], "hens.png", { type: "image/png" }));
    expect(screen.getByText("hens.png")).toBeInTheDocument();
    expect(screen.getByLabelText("Uploading…")).toBeDisabled();
  });

  it("shows tabs that move with the arrow keys (BF-4)", async () => {
    render(<DesignSystemPage />);
    const list = screen.getByRole("tablist", { name: "Specimen order status" });
    expect(list).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "All" }));
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Being prepared" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "Being prepared" })).toBeInTheDocument();
  });

  it("shows every status kind, academy bookings included (AB-5)", () => {
    render(<DesignSystemPage />);
    for (const kind of ["order", "payment", "application", "project", "registration"]) {
      expect(screen.getAllByText(kind).length, kind).toBeGreaterThan(0);
    }
    expect(screen.getAllByText("Awaiting payment").length).toBeGreaterThan(0);
  });

  it("shows the type scale, spacing and radii", () => {
    render(<DesignSystemPage />);
    for (const token of ["text-caption", "text-display", "py-section-sm", "py-section-lg", "rounded-input", "rounded-card", "rounded-pill"]) {
      expect(screen.getAllByText(token).length).toBeGreaterThan(0);
    }
  });

  it("measures the colour roles from globals.css rather than quoting them", () => {
    render(<DesignSystemPage />);
    const token = cssTokens(readFileSync(join(ROOT, "..", "..", "packages", "theme", "globals.css"), "utf8"));
    const labelOnWhite = contrast(token("--color-label"), "#ffffff").toFixed(2);
    const controlOnCream = contrast(token("--color-control"), token("--color-cream")).toFixed(2);
    expect(screen.getAllByText(`${labelOnWhite}:1`).length).toBeGreaterThan(0);
    expect(screen.getAllByText(`${controlOnCream}:1`).length).toBeGreaterThan(0);
  });
});

describe("kept out of search", () => {
  it("is noindex, nofollow, with no share card", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.openGraph).toBeNull();
    expect(metadata.twitter).toBeNull();
  });

  it("is not in the sitemap", () => {
    expect(readFileSync(join(ROOT, "app", "sitemap.ts"), "utf8")).not.toContain("design-system");
  });

  it("is linked from nowhere", () => {
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        const path = join(dir, entry);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(tsx?|mdx?)$/.test(entry) && readFileSync(path, "utf8").includes("/design-system")) {
          offenders.push(relative(ROOT, path));
        }
      }
    };
    for (const dir of ["app", "components", "lib", "../../packages/api", "../../packages/auth", "../../packages/theme", "../../packages/ui", "../../packages/site-kit", "../../packages/backoffice"]) walk(join(ROOT, dir));
    expect(offenders.filter((path) => !path.startsWith(join("app", "design-system")))).toEqual([]);
  });
});
