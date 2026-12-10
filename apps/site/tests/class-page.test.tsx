/**
 * The class page's layout (Phase 7 step 5, AB-4;
 * `product-docs/13_ACADEMY_BUSINESS_SPEC.md`).
 *
 * Breadcrumb, the `h1`, when and where, the price with seats left and
 * "Book a seat", what you will learn, the instructor, questions. Booking
 * itself is pinned by `class-booking.test.tsx`, unchanged.
 */

import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

import type { AcademyClassDetail } from "@kuyash/api/academy";
import { ACADEMY_FAQS } from "@/lib/data/academy";

vi.mock("@kuyash/api/academy", () => ({ registerForClass: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => ({ user: null, isAuthenticated: false }) }));

const { ClassDetailClient } = await import("@/app/academy/classes/[slug]/ClassDetailClient");

const CLASS: AcademyClassDetail = {
  id: "1",
  title: "Soil health and crop production",
  slug: "soil-health",
  description: "Soil science on the farm.",
  long_description: "A full day on soil.",
  instructor_name: "Amaka Eze",
  instructor: { id: "i1", name: "Amaka Eze", title: "Agronomist", bio: "", photo: null, specialties: [] },
  program_title: "",
  scheduled_date: "2027-03-02T09:00:00+01:00",
  duration: "1 day",
  location: "Kuyash Integrated Farm, Uke Karu",
  format: "IN_PERSON",
  level: "BEGINNER",
  price: "25000.00",
  total_seats: 20,
  image: "",
  seats_left: 12,
  is_full: false,
  is_open_for_registration: true,
  topics: ["Soil testing", "Composting"],
  includes: ["Lunch"],
};

describe("the class page", () => {
  it("has one main and one h1, the class's title", () => {
    const { container } = render(<ClassDetailClient cls={CLASS} />);
    expect(container.querySelectorAll("main")).toHaveLength(1);
    const h1s = screen.getAllByRole("heading", { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent(CLASS.title);
  });

  it("leads back to the academy with a breadcrumb", () => {
    render(<ClassDetailClient cls={CLASS} />);
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getByRole("link", { name: "Academy" })).toHaveAttribute("href", "/academy");
    expect(within(crumbs).getByText(CLASS.title)).toHaveAttribute("aria-current", "page");
  });

  it("gives the date, time, format and place", () => {
    render(<ClassDetailClient cls={CLASS} />);
    const facts = screen.getByRole("list", { name: "When and where" });
    expect(facts).toHaveTextContent("Tuesday, 2 March 2027");
    expect(facts).toHaveTextContent(/9:00/);
    expect(facts).toHaveTextContent("In person");
    expect(facts).toHaveTextContent("Kuyash Integrated Farm, Uke Karu");
  });

  it("shows the price, the seats left and a way to book", () => {
    render(<ClassDetailClient cls={CLASS} />);
    expect(screen.getAllByText("₦25,000.00").length).toBeGreaterThan(0);
    expect(screen.getByText("12 of 20")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Book a seat" })).toHaveAttribute("href", "#book");
    expect(document.getElementById("book")).not.toBeNull();
  });

  it("offers no booking link when the class is full", () => {
    render(<ClassDetailClient cls={{ ...CLASS, seats_left: 0, is_full: true, is_open_for_registration: false }} />);
    expect(screen.queryByRole("link", { name: "Book a seat" })).toBeNull();
  });

  it("says what you will learn, who teaches and answers questions", () => {
    render(<ClassDetailClient cls={CLASS} />);
    const learn = screen.getByRole("heading", { level: 2, name: "What you will learn" }).closest("section")!;
    expect(learn).toHaveTextContent("Soil testing");
    expect(learn).toHaveTextContent("Composting");

    const instructor = screen.getByRole("heading", { level: 2, name: "Your instructor" }).closest("section")!;
    expect(instructor).toHaveTextContent("Amaka Eze");
    expect(instructor).toHaveTextContent("Agronomist");

    const questions = screen.getByRole("heading", { level: 2, name: "Questions" }).closest("section")!;
    for (const faq of ACADEMY_FAQS) expect(within(questions).getByRole("button", { name: faq.question })).toBeInTheDocument();
  });

  it("leaves the instructor out when the class has none", () => {
    render(<ClassDetailClient cls={{ ...CLASS, instructor: null }} />);
    expect(screen.queryByRole("heading", { name: "Your instructor" })).toBeNull();
  });
});
