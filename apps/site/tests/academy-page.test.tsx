import { existsSync } from "node:fs";
import { join } from "node:path";

import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AcademyClass, Instructor, Program, Testimonial } from "@kuyash/api/academy";
import { ACADEMY_CLAIMS, ACADEMY_FAQS, ADMISSION_STEPS } from "@/lib/data/academy";

/**
 * `/academy`, trimmed (Phase 7 step 5, AB-2;
 * `product-docs/13_ACADEMY_BUSINESS_SPEC.md`).
 *
 * Eight blocks, in order: hero, programmes (API), what you get (the six
 * claims), next classes (API), how joining works, instructors (API, only when
 * there are any), questions, newsletter. The stats strip, "Why the academy",
 * "Learning experience" and the methodology diagram are gone.
 */

const api = vi.hoisted(() => ({
  fetchClassesPublic: vi.fn(),
  fetchInstructorsPublic: vi.fn(),
  fetchProgramsPublic: vi.fn(),
  fetchTestimonialsPublic: vi.fn(),
}));
vi.mock("@kuyash/api/academy", () => api);
vi.mock("@kuyash/api/store-config", () => ({ storeConfig: async () => null }));
vi.mock("@kuyash/site-kit/site-photos/fetch", () => ({ sitePhoto: async () => ({ src: "/x.webp", alt: "" }) }));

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

const AcademyPage = (await import("@/app/academy/page")).default;

function program(id: string, title: string, over: Partial<Program> = {}): Program {
  return {
    id,
    title,
    slug: id,
    description: `${title}, as staff wrote it.`,
    duration: "3 months",
    level: "ALL_LEVELS",
    price: "120000.00",
    certification: "",
    outcomes: [],
    category: "Livestock",
    icon: "Bird",
    ...over,
  };
}

function cls(id: string, title: string, over: Partial<AcademyClass> = {}): AcademyClass {
  return {
    id,
    title,
    slug: id,
    description: "",
    instructor_name: "",
    program_title: "",
    scheduled_date: "2027-02-01T09:00:00Z",
    duration: "1 day",
    location: "Kuyash Integrated Farm, Uke Karu",
    format: "IN_PERSON",
    level: "BEGINNER",
    price: "25000.00",
    total_seats: 20,
    seats_left: 7,
    image: "",
    is_full: false,
    is_open_for_registration: true,
    ...over,
  };
}

const INSTRUCTOR: Instructor = {
  id: "i1",
  name: "Amaka Eze",
  title: "Poultry lead",
  bio: "",
  photo: null,
  specialties: ["Layers"],
};

function section(name: string | RegExp): HTMLElement {
  return screen.getByRole("heading", { level: 2, name }).closest("section") as HTMLElement;
}

beforeEach(() => {
  vi.stubEnv("SITE_PHOTOS_SOURCE", "builtin");
  api.fetchProgramsPublic.mockResolvedValue([program("p1", "Poultry production", { certification: "NABTEB certificate" })]);
  api.fetchClassesPublic.mockResolvedValue([cls("c1", "Layer management day")]);
  api.fetchInstructorsPublic.mockResolvedValue([INSTRUCTOR]);
  // None by default: no cohort has run, and nothing is seeded.
  api.fetchTestimonialsPublic.mockResolvedValue([]);
});

describe("/academy", () => {
  it("has one main and one h1", async () => {
    const { container } = render(await AcademyPage());
    expect(container.querySelectorAll("main")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("shows its blocks in the agreed order", async () => {
    render(await AcademyPage());
    const main = screen.getByRole("main");
    const sections = Array.from(main.children);
    expect(sections[0]!.querySelector("h1")).not.toBeNull();
    const h2s = within(main)
      .getAllByRole("heading", { level: 2 })
      .map((h) => h.textContent);
    expect(h2s).toEqual([
      "Programmes",
      "More than a class — a career transformation.",
      "Next classes",
      // DESIGN's two-line headings (owner, 17 December 2026): "How joining
      // works" moved to the eyebrow and "Questions" became DESIGN's heading.
      "From application to certificate.",
      "Instructors",
      "Questions we get asked most.",
      "Get agricultural insights delivered to your inbox.",
    ]);
  });

  it("opens on a dark photo hero with the two ways in", async () => {
    render(await AcademyPage());
    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!;
    expect(hero.className).toMatch(/bg-dark|bg-ink/);
    expect(hero.querySelector("img")).not.toBeNull();
    expect(within(hero).getByRole("link", { name: "See programmes" })).toHaveAttribute("href", "#programs");
    expect(within(hero).getByRole("link", { name: "Upcoming classes" })).toHaveAttribute("href", "#classes");
  });

  it("lists the programmes the API returns, each card one link", async () => {
    api.fetchProgramsPublic.mockResolvedValue([
      program("p1", "Poultry production", { certification: "NABTEB certificate" }),
      program("p2", "Catfish grow-out", { price: "0.00" }),
    ]);
    render(await AcademyPage());
    const programmes = section("Programmes");
    expect(api.fetchProgramsPublic).toHaveBeenCalled();
    const cards = within(programmes).getAllByRole("heading", { level: 3 });
    expect(cards.map((h) => h.textContent)).toEqual(["Poultry production", "Catfish grow-out"]);

    const first = cards[0]!.closest("a")!;
    expect(first).toHaveAttribute("href", "/academy#classes");
    expect(within(first).queryAllByRole("link")).toHaveLength(0);
    expect(first).toHaveTextContent("All levels");
    expect(first).toHaveTextContent("3 months");
    expect(first).toHaveTextContent("₦120,000.00");
    expect(first).toHaveTextContent("NABTEB certificate");
    // No certification line for a programme without one.
    expect(cards[1]!.closest("a")).not.toHaveTextContent(/certificat/i);
    expect(cards[1]!.closest("a")).toHaveTextContent("Free");
  });

  it("says so when there are no programmes", async () => {
    api.fetchProgramsPublic.mockResolvedValue([]);
    render(await AcademyPage());
    const programmes = section("Programmes");
    expect(within(programmes).getByText("No programmes are listed right now.")).toBeInTheDocument();
    expect(within(programmes).queryAllByRole("heading", { level: 3 })).toHaveLength(0);
  });

  it("names every claim the owner confirmed under the why-the-academy heading", async () => {
    render(await AcademyPage());
    const block = section("More than a class — a career transformation.");
    // DESIGN's heading, chosen by the owner on 16 December 2026.
    expect(within(block).getByText("Why Kuyash Academy")).toBeInTheDocument();
    for (const claim of ACADEMY_CLAIMS) {
      expect(within(block).getByRole("heading", { level: 3, name: claim.title })).toBeInTheDocument();
      expect(within(block).getByText(claim.text)).toBeInTheDocument();
    }
  });

  it("lists the classes the API returns with date, place, seats left and price", async () => {
    render(await AcademyPage());
    const classes = section("Next classes");
    expect(classes.id).toBe("classes");
    expect(api.fetchClassesPublic).toHaveBeenCalled();
    const item = within(classes).getByRole("heading", { level: 3, name: "Layer management day" }).closest("li")!;
    expect(item).toHaveTextContent("1 February 2027");
    expect(item).toHaveTextContent("Kuyash Integrated Farm, Uke Karu");
    expect(item).toHaveTextContent("7 seats left");
    expect(item).toHaveTextContent("₦25,000.00");
    expect(within(item).getByRole("link", { name: /register/i })).toHaveAttribute("href", "/academy/classes/c1");
  });

  it("points to the newsletter when no class is scheduled", async () => {
    api.fetchClassesPublic.mockResolvedValue([]);
    render(await AcademyPage());
    const classes = section("Next classes");
    expect(within(classes).getByText("No classes are scheduled right now.")).toBeInTheDocument();
    expect(within(classes).getByRole("link", { name: /hear about new classes/i })).toHaveAttribute("href", "#newsletter");
    const newsletter = section("Get agricultural insights delivered to your inbox.");
    expect(newsletter.id).toBe("newsletter");
    // DESIGN's block, chosen by the owner on 16 December 2026.
    expect(within(newsletter).getByText("Stay connected")).toBeInTheDocument();
    expect(within(newsletter).getByText("No spam. Unsubscribe anytime.")).toBeInTheDocument();
  });

  it("keeps its sections when the API cannot be reached", async () => {
    api.fetchProgramsPublic.mockRejectedValue(new Error("down"));
    api.fetchClassesPublic.mockRejectedValue(new Error("down"));
    api.fetchInstructorsPublic.mockRejectedValue(new Error("down"));
    render(await AcademyPage());
    expect(screen.getByText("No programmes are listed right now.")).toBeInTheDocument();
    expect(screen.getByText("No classes are scheduled right now.")).toBeInTheDocument();
  });

  it("explains how joining works, step by step", async () => {
    render(await AcademyPage());
    const steps = within(section("From application to certificate.")).getByRole("list");
    expect(within(steps).getAllByRole("listitem")).toHaveLength(ADMISSION_STEPS.length);
    for (const step of ADMISSION_STEPS) expect(steps).toHaveTextContent(step.description);
  });

  it("shows the steps as numbered cards on a dark band (DESIGN's journey, owner 17 December 2026)", async () => {
    render(await AcademyPage());
    const block = section("From application to certificate.");
    expect(block.className).toMatch(/bg-primary-dark/);
    expect(within(block).getByText("How joining works")).toHaveClass("eyebrow", "text-on-dark-label");
    const items = within(within(block).getByRole("list")).getAllByRole("listitem");
    ADMISSION_STEPS.forEach((step, i) => {
      expect(within(items[i]!).getByText(step.step)).toBeInTheDocument();
      expect(within(items[i]!).getByRole("heading", { level: 3, name: step.title })).toBeInTheDocument();
    });
  });

  it("shows the instructors from the API", async () => {
    render(await AcademyPage());
    const block = section("Instructors");
    expect(within(block).getByRole("heading", { level: 3, name: "Amaka Eze" })).toBeInTheDocument();
    expect(block).toHaveTextContent("Poultry lead");
  });

  it("leaves the instructors block out when there are none", async () => {
    api.fetchInstructorsPublic.mockResolvedValue([]);
    render(await AcademyPage());
    expect(screen.queryByRole("heading", { level: 2, name: "Instructors" })).toBeNull();
  });

  it("answers the questions in an accordion", async () => {
    render(await AcademyPage());
    const block = section("Questions we get asked most.");
    for (const faq of ACADEMY_FAQS) {
      const button = within(block).getByRole("button", { name: faq.question });
      // The first question starts open, as on DESIGN's page (owner, 17 December 2026).
      expect(button).toHaveAttribute("aria-expanded", faq === ACADEMY_FAQS[0] ? "true" : "false");
      const panel = document.getElementById(button.getAttribute("aria-controls")!)!;
      expect(panel).toHaveTextContent(faq.answer);
    }
  });

  it("opens one answer at a time and closes it again", async () => {
    render(await AcademyPage());
    const block = section("Questions we get asked most.");
    const [first, second] = ACADEMY_FAQS.map((faq) => within(block).getByRole("button", { name: faq.question }));
    const panel = (b: HTMLElement) => document.getElementById(b.getAttribute("aria-controls")!)!;
    expect(panel(first!)).toBeVisible();
    expect(panel(second!)).not.toBeVisible();

    fireEvent.click(second!);
    expect(second).toHaveAttribute("aria-expanded", "true");
    expect(panel(second!)).toBeVisible();
    expect(first).toHaveAttribute("aria-expanded", "false");
    expect(panel(first!)).not.toBeVisible();

    fireEvent.click(second!);
    expect(second).toHaveAttribute("aria-expanded", "false");
    expect(panel(second!)).not.toBeVisible();
  });

  it("heads the questions with DESIGN's label, lead and a way to ask", async () => {
    render(await AcademyPage());
    const block = section("Questions we get asked most.");
    expect(within(block).getByText("Frequently asked")).toHaveClass("eyebrow", "text-label");
    expect(within(block).getByText("get asked most.")).toHaveClass("text-primary");
    // No "admissions team" exists: the button says what it does. With no store
    // address configured it opens the contact form (tests/contact-single-source).
    expect(block).not.toHaveTextContent(/admissions team/i);
    expect(within(block).getByRole("link", { name: "Ask us a question" })).toHaveAttribute("href", "/contact");
  });

  it("has dropped the stats strip and the hand-written sections", () => {
    for (const name of ["AcademyStats", "WhyAcademy", "LearningExperience", "AcademyMethodology", "AcademyNav"]) {
      expect(existsSync(join(process.cwd(), "app", "academy", "sections", `${name}.tsx`)), name).toBe(false);
    }
  });
});

describe("graduate testimonials (BE #91, owner 16 December 2026)", () => {
  const STORY: Testimonial = {
    id: "t1",
    quote: "The poultry class changed how I feed my birds.",
    name: "A real graduate",
    role: "Poultry farmer",
    location: "Nasarawa State",
    result: "Lower feed costs",
    program_title: "Poultry production",
    photo: null,
  };

  it("shows no section until staff publish one", async () => {
    render(await AcademyPage());
    expect(screen.queryByText("Student success")).toBeNull();
  });

  it("shows each published testimonial with its result, programme and byline", async () => {
    api.fetchTestimonialsPublic.mockResolvedValue([STORY]);
    render(await AcademyPage());
    const block = section("Farmers who transformed their practice and income.");
    expect(within(block).getByText("Student success")).toBeInTheDocument();
    const card = within(block).getByRole("figure");
    expect(within(card).getByText(/The poultry class changed how I feed my birds\./)).toBeInTheDocument();
    expect(within(card).getByText("Lower feed costs")).toBeInTheDocument();
    expect(within(card).getByText("Poultry production")).toBeInTheDocument();
    expect(within(card).getByText("A real graduate")).toBeInTheDocument();
    expect(within(card).getByText("Poultry farmer, Nasarawa State")).toBeInTheDocument();
  });

  it("shows no stars or ratings: the API has none", async () => {
    api.fetchTestimonialsPublic.mockResolvedValue([STORY]);
    render(await AcademyPage());
    const block = section("Farmers who transformed their practice and income.");
    expect(within(block).queryByLabelText(/star|rating/i)).toBeNull();
  });

  it("sits after the instructors and before the questions", async () => {
    api.fetchTestimonialsPublic.mockResolvedValue([STORY]);
    render(await AcademyPage());
    const h2s = within(screen.getByRole("main"))
      .getAllByRole("heading", { level: 2 })
      .map((h) => h.textContent);
    expect(h2s.indexOf("Farmers who transformed their practice and income.")).toBe(h2s.indexOf("Instructors") + 1);
    expect(h2s.indexOf("Questions we get asked most.")).toBe(h2s.indexOf("Instructors") + 2);
  });
});
