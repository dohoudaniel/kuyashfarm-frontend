import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";
import type { StaffTestimonial } from "@kuyash/api/admin";
import { expectAsksFirst } from "./confirm-delete";

/**
 * Graduate testimonials in the back office (BE #91; owner, 16 December 2026).
 *
 * The academy page shows what staff publish here. A testimonial is a real
 * person's words, name and photograph, so it is published only once their
 * consent is recorded; the server refuses otherwise, and this screen says so
 * before anyone tries. New entries start as drafts.
 */

const admin = {
  listTestimonials: vi.fn(),
  listStaffPrograms: vi.fn(),
  createTestimonial: vi.fn(),
  updateTestimonial: vi.fn(),
  deleteTestimonial: vi.fn(),
};

vi.mock("@kuyash/api/admin", () =>
  Object.fromEntries(
    Object.keys(admin).map((key) => [
      key,
      (...args: unknown[]) => admin[key as keyof typeof admin](...args),
    ]),
  ),
);

const { ManageTestimonials } = await import("@kuyash/backoffice/academy/ManageTestimonials");

const PUBLISHED: StaffTestimonial = {
  id: "t1",
  quote: "The poultry class changed how I feed my birds.",
  name: "Ada Graduate",
  role: "Poultry farmer",
  location: "Nasarawa State",
  result: "Lower feed costs",
  program: "p1",
  photo: null,
  consent_confirmed: true,
  consent_note: "Signed form, 10 December 2026",
  is_published: true,
  sort_order: 0,
};

const DRAFT: StaffTestimonial = {
  ...PUBLISHED,
  id: "t2",
  name: "Bola Draft",
  consent_confirmed: false,
  consent_note: "",
  is_published: false,
};

beforeEach(() => {
  for (const fn of Object.values(admin)) fn.mockReset();
  admin.listTestimonials.mockResolvedValue([PUBLISHED, DRAFT]);
  admin.listStaffPrograms.mockResolvedValue([{ id: "p1", title: "Poultry production", slug: "poultry" }]);
  admin.createTestimonial.mockResolvedValue({ ...DRAFT, id: "t3" });
  admin.updateTestimonial.mockResolvedValue(PUBLISHED);
  admin.deleteTestimonial.mockResolvedValue(null);
});

function row(name: string): HTMLElement {
  return screen.getByText(name).closest("li") as HTMLElement;
}

describe("the list", () => {
  it("shows each entry with its status and whether consent is recorded", async () => {
    render(<ManageTestimonials />);
    await screen.findByText("Ada Graduate");
    expect(within(row("Ada Graduate")).getByText("Published")).toBeInTheDocument();
    expect(within(row("Ada Graduate")).getByText(/consent recorded/i)).toBeInTheDocument();
    expect(within(row("Bola Draft")).getByText("Draft")).toBeInTheDocument();
    expect(within(row("Bola Draft")).getByText(/no consent recorded/i)).toBeInTheDocument();
  });

  it("says when there are none yet", async () => {
    admin.listTestimonials.mockResolvedValue([]);
    render(<ManageTestimonials />);
    expect(await screen.findByText(/no testimonials yet/i)).toBeInTheDocument();
  });
});

describe("publishing", () => {
  it("cannot publish an entry without consent, and says why", async () => {
    render(<ManageTestimonials />);
    await screen.findByText("Bola Draft");
    expect(within(row("Bola Draft")).getByRole("button", { name: "Publish Bola Draft" })).toBeDisabled();
    expect(within(row("Bola Draft")).getByText(/record their consent to publish/i)).toBeInTheDocument();
  });

  it("unpublishes a published entry", async () => {
    render(<ManageTestimonials />);
    await screen.findByText("Ada Graduate");
    await userEvent.click(within(row("Ada Graduate")).getByRole("button", { name: "Unpublish Ada Graduate" }));
    await waitFor(() => expect(admin.updateTestimonial).toHaveBeenCalledWith("t1", { is_published: false }));
  });
});

describe("adding", () => {
  it("saves a new entry as a draft with every field", async () => {
    admin.listTestimonials.mockResolvedValue([]);
    render(<ManageTestimonials />);
    await screen.findByText(/no testimonials yet/i);

    const form = screen.getByRole("form", { name: "Add a testimonial" });
    await userEvent.type(within(form).getByLabelText(/^quote/i), "Real words.");
    await userEvent.type(within(form).getByLabelText(/^name/i), "Chika Real");
    await userEvent.type(within(form).getByLabelText(/^role/i), "Fish farmer");
    await userEvent.type(within(form).getByLabelText(/^location/i), "Abuja");
    await userEvent.type(within(form).getByLabelText(/^result/i), "First harvest sold");
    await userEvent.selectOptions(within(form).getByLabelText(/^programme/i), "p1");
    await userEvent.click(within(form).getByLabelText(/agreed to their words/i));
    await userEvent.type(within(form).getByLabelText(/how and when they agreed/i), "Signed form");
    await userEvent.click(within(form).getByRole("button", { name: "Add testimonial" }));

    await waitFor(() =>
      expect(admin.createTestimonial).toHaveBeenCalledWith(
        {
          quote: "Real words.",
          name: "Chika Real",
          role: "Fish farmer",
          location: "Abuja",
          result: "First harvest sold",
          program: "p1",
          consent_confirmed: true,
          consent_note: "Signed form",
          is_published: false,
          sort_order: 0,
        },
        undefined,
      ),
    );
  });

  it("offers publishing only once consent is ticked", async () => {
    admin.listTestimonials.mockResolvedValue([]);
    render(<ManageTestimonials />);
    await screen.findByText(/no testimonials yet/i);
    const form = screen.getByRole("form", { name: "Add a testimonial" });
    const publish = within(form).getByLabelText(/publish on the academy page/i);
    expect(publish).toBeDisabled();
    await userEvent.click(within(form).getByLabelText(/agreed to their words/i));
    expect(publish).toBeEnabled();
  });

  it("needs a quote and a name", async () => {
    admin.listTestimonials.mockResolvedValue([]);
    render(<ManageTestimonials />);
    await screen.findByText(/no testimonials yet/i);
    const form = screen.getByRole("form", { name: "Add a testimonial" });
    await userEvent.click(within(form).getByRole("button", { name: "Add testimonial" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/quote and a name/i);
    expect(admin.createTestimonial).not.toHaveBeenCalled();
  });

  it("shows the server's refusal", async () => {
    admin.listTestimonials.mockResolvedValue([]);
    admin.createTestimonial.mockRejectedValue(
      new ApiError("Record the person's consent before publishing.", 400),
    );
    render(<ManageTestimonials />);
    await screen.findByText(/no testimonials yet/i);
    const form = screen.getByRole("form", { name: "Add a testimonial" });
    await userEvent.type(within(form).getByLabelText(/^quote/i), "Real words.");
    await userEvent.type(within(form).getByLabelText(/^name/i), "Chika Real");
    await userEvent.click(within(form).getByRole("button", { name: "Add testimonial" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/record the person's consent/i);
  });
});

describe("editing and deleting", () => {
  it("edits an entry in place", async () => {
    render(<ManageTestimonials />);
    await screen.findByText("Ada Graduate");
    await userEvent.click(within(row("Ada Graduate")).getByRole("button", { name: "Edit Ada Graduate" }));
    const form = screen.getByRole("form", { name: "Edit Ada Graduate" });
    const result = within(form).getByLabelText(/^result/i);
    await userEvent.clear(result);
    await userEvent.type(result, "Doubled yield");
    await userEvent.click(within(form).getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(admin.updateTestimonial).toHaveBeenCalledWith(
        "t1",
        expect.objectContaining({ result: "Doubled yield", is_published: true, consent_confirmed: true }),
        undefined,
      ),
    );
  });

  it("asks before deleting, and Cancel or Escape send nothing (BF-1)", async () => {
    render(<ManageTestimonials />);
    await screen.findByText("Ada Graduate");
    await expectAsksFirst({
      open: () => userEvent.click(within(row("Ada Graduate")).getByRole("button", { name: "Delete Ada Graduate" })),
      title: /delete this testimonial/i,
      says: [/ada graduate/i],
      confirm: /delete testimonial/i,
      call: admin.deleteTestimonial,
      args: ["t1"],
    });
  });
});
