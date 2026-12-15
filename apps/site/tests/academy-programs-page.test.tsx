import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * `/academy/programs` lists the programmes the API returns (F3).
 *
 * It used to render a hardcoded catalogue from `lib/data/catalog.ts`, with
 * ratings, enrolment counts, prices and "NABTEB certified" badges that staff
 * could not change, while the API held a different set. A programme created
 * in the back office never appeared here, and one the farm never offered did.
 */

const fetchProgramsPublic = vi.fn();
vi.mock("@kuyash/api/academy", () => ({
  fetchProgramsPublic: (...a: unknown[]) => fetchProgramsPublic(...a),
}));

vi.stubGlobal(
  "IntersectionObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  },
);

const ProgramsPage = (await import("@/app/academy/programs/page")).default;

function program(id: string, title: string, category: string, level = "BEGINNER") {
  return {
    id,
    title,
    slug: id,
    description: `${title}, from the back office.`,
    duration: "3 months",
    level,
    price: "120000.00",
    certification: "Certificate of completion",
    outcomes: ["An outcome staff wrote"],
    category,
    icon: "Fish",
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("the programme catalogue", () => {
  it("lists exactly the programmes the API returns", async () => {
    fetchProgramsPublic.mockResolvedValue([
      program("p1", "Catfish grow-out", "Aquaculture"),
      program("p2", "Layer management", "Poultry"),
    ]);

    render(await ProgramsPage());

    expect(fetchProgramsPublic).toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "Catfish grow-out" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Layer management" })).toBeInTheDocument();
    // h2 under the page's h1: as h3 they skipped a level (step 7 probe).
    expect(screen.getAllByRole("heading", { level: 2, name: /catfish|layer/i })).toHaveLength(2);
    // The price the API sent, not one typed into a file.
    expect(screen.getAllByText("₦120,000.00")).toHaveLength(2);
    // Nothing from the old hardcoded catalogue.
    expect(screen.queryByText("Animal Husbandry")).not.toBeInTheDocument();
    expect(screen.queryByText(/Most Popular|demand$/)).not.toBeInTheDocument();
  });

  it("says so, rather than inventing a list, when there are none", async () => {
    fetchProgramsPublic.mockResolvedValue([]);

    render(await ProgramsPage());

    expect(screen.queryAllByRole("heading", { level: 2 })).toHaveLength(0);
    expect(screen.getByText(/no programmes are listed/i)).toBeInTheDocument();
  });

  it("degrades to the same empty state when the API cannot be reached", async () => {
    fetchProgramsPublic.mockRejectedValue(new Error("ECONNREFUSED"));

    render(await ProgramsPage());

    expect(screen.getByText(/no programmes are listed/i)).toBeInTheDocument();
  });

  it("has one main, one h1 and a breadcrumb back to the academy", async () => {
    fetchProgramsPublic.mockResolvedValue([program("p1", "Catfish grow-out", "Aquaculture")]);

    const { container } = render(await ProgramsPage());

    expect(container.querySelectorAll("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Programmes" })).toBeInTheDocument();
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getByRole("link", { name: "Academy" })).toHaveAttribute("href", "/academy");
    expect(within(crumbs).getByText("Programmes")).toHaveAttribute("aria-current", "page");
  });

  it("makes each card one link to the schedule", async () => {
    fetchProgramsPublic.mockResolvedValue([program("p1", "Catfish grow-out", "Aquaculture")]);

    render(await ProgramsPage());

    const card = screen.getByRole("heading", { level: 2, name: "Catfish grow-out" }).closest("a")!;
    expect(card).toHaveAttribute("href", "/academy#classes");
    expect(card).toHaveTextContent("Beginner");
    expect(card).toHaveTextContent("3 months");
  });

  it("filters by category and by level, from the values the data holds", async () => {
    fetchProgramsPublic.mockResolvedValue([
      program("p1", "Catfish grow-out", "Aquaculture", "BEGINNER"),
      program("p2", "Layer management", "Poultry", "ADVANCED"),
      program("p3", "Broiler basics", "Poultry", "BEGINNER"),
    ]);
    const user = userEvent.setup();
    render(await ProgramsPage());

    const category = screen.getByRole("combobox", { name: "Category" });
    expect(within(category).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "All categories",
      "Aquaculture",
      "Poultry",
    ]);
    await user.selectOptions(category, "Poultry");
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Layer management",
      "Broiler basics",
    ]);

    const level = screen.getByRole("combobox", { name: "Level" });
    expect(within(level).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Any level",
      "Advanced",
      "Beginner",
    ]);
    await user.selectOptions(level, "BEGINNER");
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Broiler basics"]);
  });

  it("names the no-filter choice apart from the level 'All levels' (P8-D-4)", async () => {
    // A programme open to every level is "All levels"; the no-filter choice
    // used the same words, so the list read "All levels" twice.
    fetchProgramsPublic.mockResolvedValue([
      program("p1", "Catfish grow-out", "Aquaculture", "ALL_LEVELS"),
      program("p2", "Layer management", "Poultry", "BEGINNER"),
    ]);
    render(await ProgramsPage());

    const level = screen.getByRole("combobox", { name: "Level" });
    const labels = within(level).getAllByRole("option").map((o) => o.textContent);
    expect(labels[0]).toBe("Any level");
    expect(labels.filter((label) => label === "All levels")).toHaveLength(1);
  });

  it("says when nothing matches, and clears the filters", async () => {
    fetchProgramsPublic.mockResolvedValue([
      program("p1", "Catfish grow-out", "Aquaculture", "BEGINNER"),
      program("p2", "Layer management", "Poultry", "ADVANCED"),
    ]);
    const user = userEvent.setup();
    render(await ProgramsPage());

    await user.selectOptions(screen.getByRole("combobox", { name: "Category" }), "Aquaculture");
    await user.selectOptions(screen.getByRole("combobox", { name: "Level" }), "ADVANCED");
    expect(screen.queryAllByRole("heading", { level: 2 })).toHaveLength(0);
    expect(screen.getByText("No programmes match these filters.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    // h2 under the page's h1: as h3 they skipped a level (step 7 probe).
    expect(screen.getAllByRole("heading", { level: 2, name: /catfish|layer/i })).toHaveLength(2);
  });

  it("has no hardcoded catalogue left to fall back on", () => {
    expect(existsSync(join(process.cwd(), "lib", "data", "catalog.ts"))).toBe(false);
  });
});
