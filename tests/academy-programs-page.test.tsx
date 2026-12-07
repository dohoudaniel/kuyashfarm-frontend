import { render, screen } from "@testing-library/react";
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
vi.mock("@/lib/api/academy", () => ({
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

function program(id: string, title: string, category: string) {
  return {
    id,
    title,
    slug: id,
    description: `${title}, from the back office.`,
    duration: "3 months",
    level: "Beginner",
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
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(2);
    // The price the API sent, not one typed into a file.
    expect(screen.getAllByText("₦120,000.00")).toHaveLength(2);
    // Nothing from the old hardcoded catalogue.
    expect(screen.queryByText("Animal Husbandry")).not.toBeInTheDocument();
    expect(screen.queryByText(/Most Popular|demand$/)).not.toBeInTheDocument();
  });

  it("says so, rather than inventing a list, when there are none", async () => {
    fetchProgramsPublic.mockResolvedValue([]);

    render(await ProgramsPage());

    expect(screen.queryAllByRole("heading", { level: 3 })).toHaveLength(0);
    expect(screen.getByText(/no programmes are listed/i)).toBeInTheDocument();
  });

  it("degrades to the same empty state when the API cannot be reached", async () => {
    fetchProgramsPublic.mockRejectedValue(new Error("ECONNREFUSED"));

    render(await ProgramsPage());

    expect(screen.getByText(/no programmes are listed/i)).toBeInTheDocument();
  });

  it("has no hardcoded catalogue left to fall back on", () => {
    expect(existsSync(join(process.cwd(), "lib", "data", "catalog.ts"))).toBe(false);
  });
});
