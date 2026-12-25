import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";
import { abilitiesOf } from "./accounts";
import { expectAsksFirst } from "./confirm-delete";

/**
 * Class pages and instructor profiles in the back office (Phase 6, CMS-4).
 *
 * The public class page shows a cover, a full description, topics, what the
 * fee includes, format, level and duration, and the instructor's bio, photo
 * and specialties. The back office could set none of them: they were
 * reachable only through Django admin, which is off in production.
 */

const admin = {
  listStaffClasses: vi.fn(),
  listInstructors: vi.fn(),
  listStaffPrograms: vi.fn(),
  createClass: vi.fn(),
  updateClass: vi.fn(),
  deleteClass: vi.fn(),
  createInstructor: vi.fn(),
  updateInstructor: vi.fn(),
  deleteInstructor: vi.fn(),
  checkSeats: vi.fn(),
  createProgram: vi.fn(),
  updateProgram: vi.fn(),
  deleteProgram: vi.fn(),
};

vi.mock("@kuyash/api/admin", () =>
  Object.fromEntries(
    Object.keys(admin).map((key) => [
      key,
      (...args: unknown[]) => admin[key as keyof typeof admin](...args),
    ]),
  ),
);

// Prices are an administrator's (A4 SEC-8), so the screen asks who is signed in.
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ user: { role: "ADMIN", abilities: abilitiesOf("ADMIN") } }),
}));

const { ManageClasses } = await import("@kuyash/backoffice/academy/ManageClasses");

const CLS = {
  id: "c1",
  title: "Poultry basics",
  slug: "poultry-basics",
  instructor: "i1",
  program: null,
  scheduled_date: "2027-02-01T09:00:00Z",
  location: "Kuyash Integrated Farm",
  price: "25000.00",
  total_seats: 20,
  seats_taken: 3,
  seats_left: 17,
  is_active: true,
  description: "",
  long_description: "Old words.",
  topics: ["Brooding"],
  includes: ["Lunch"],
  format: "IN_PERSON",
  level: "ALL_LEVELS",
  duration: "2 hours",
  image: "/images/stock/academy-poultry.webp",
  image_photo: null,
  image_url: "/images/stock/academy-poultry.webp",
};

const PERSON = {
  id: "i1",
  name: "Ejiro",
  title: "Head of Poultry",
  bio: "",
  photo: null,
  specialties: [],
  is_active: true,
};

const png = () => new File([new Uint8Array(10)], "p.png", { type: "image/png" });
const gif = () => new File([new Uint8Array(10)], "p.gif", { type: "image/gif" });

beforeEach(() => {
  vi.clearAllMocks();
  admin.listStaffClasses.mockResolvedValue({
    results: [CLS], count: 1, page: 1, pages: 1, next: null, previous: null,
  });
  admin.listInstructors.mockResolvedValue([PERSON]);
  admin.listStaffPrograms.mockResolvedValue([]);
  admin.updateClass.mockResolvedValue(CLS);
  admin.updateInstructor.mockResolvedValue(PERSON);
});

async function openClassEditor() {
  render(<ManageClasses />);
  await userEvent.click(await screen.findByRole("button", { name: /edit the page for poultry basics/i }));
  return screen.findByRole("form", { name: /page for poultry basics/i });
}

async function openInstructorEditor() {
  render(<ManageClasses />);
  await userEvent.click(await screen.findByRole("button", { name: /edit ejiro/i }));
  return screen.findByRole("form", { name: /profile of ejiro/i });
}

describe("a class page", () => {
  it("saves every field the public page shows", async () => {
    const form = await openClassEditor();
    const f = within(form);

    await userEvent.clear(f.getByLabelText(/full description/i));
    await userEvent.type(f.getByLabelText(/full description/i), "Three hours on brooding.");
    await userEvent.clear(f.getByLabelText(/topics/i));
    await userEvent.type(f.getByLabelText(/topics/i), "Brooding{enter}Feed ratios{enter}{enter}");
    await userEvent.clear(f.getByLabelText(/included/i));
    await userEvent.type(f.getByLabelText(/included/i), "Lunch{enter}Certificate");
    await userEvent.selectOptions(f.getByLabelText(/format/i), "HYBRID");
    await userEvent.selectOptions(f.getByLabelText(/level/i), "INTERMEDIATE");
    await userEvent.clear(f.getByLabelText(/duration/i));
    await userEvent.type(f.getByLabelText(/duration/i), "3 hours");
    await userEvent.click(f.getByRole("button", { name: /save page/i }));

    await waitFor(() => expect(admin.updateClass).toHaveBeenCalled());
    const [slug, input, photo] = admin.updateClass.mock.calls[0]!;
    expect(slug).toBe("poultry-basics");
    expect(input).toEqual({
      long_description: "Three hours on brooding.",
      topics: ["Brooding", "Feed ratios"],
      includes: ["Lunch", "Certificate"],
      format: "HYBRID",
      level: "INTERMEDIATE",
      duration: "3 hours",
    });
    expect(photo).toBeUndefined();
  });

  it("uploads a cover photograph with the save", async () => {
    const form = await openClassEditor();
    const photo = png();

    await userEvent.upload(within(form).getByLabelText(/cover photograph/i), photo);
    await userEvent.click(within(form).getByRole("button", { name: /save page/i }));

    await waitFor(() => expect(admin.updateClass).toHaveBeenCalled());
    expect(admin.updateClass.mock.calls[0]![2]).toBe(photo);
  });

  it("refuses a file that is not a photograph before sending it", async () => {
    const form = await openClassEditor();

    await userEvent.upload(within(form).getByLabelText(/cover photograph/i), gif(), {
      applyAccept: false,
    });
    await userEvent.click(within(form).getByRole("button", { name: /save page/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/jpeg, png, webp or avif/i);
    expect(admin.updateClass).not.toHaveBeenCalled();
  });
});

describe("an instructor's profile", () => {
  it("asks before deleting an instructor, and Cancel or Escape send nothing (BF-1)", async () => {
    admin.deleteInstructor.mockResolvedValue(null);
    render(<ManageClasses />);
    const button = await screen.findByRole("button", { name: /^delete ejiro$/i });

    await expectAsksFirst({
      open: () => userEvent.click(button),
      title: /delete this instructor/i,
      says: [/delete ejiro\? an instructor named on a class cannot be deleted/i],
      confirm: /delete instructor/i,
      call: admin.deleteInstructor,
      args: ["i1"],
    });
    expect(admin.deleteClass).not.toHaveBeenCalled();
    expect(await screen.findByText(/instructor removed/i)).toBeInTheDocument();
  });

  it("saves the name, title, bio and specialties", async () => {
    const form = await openInstructorEditor();
    const f = within(form);

    await userEvent.type(f.getByLabelText(/bio/i), "Twenty years with layers.");
    await userEvent.type(f.getByLabelText(/specialties/i), "Layers{enter}Brooding");
    await userEvent.click(f.getByRole("button", { name: /save profile/i }));

    await waitFor(() => expect(admin.updateInstructor).toHaveBeenCalled());
    const [id, input, photo] = admin.updateInstructor.mock.calls[0]!;
    expect(id).toBe("i1");
    expect(input).toEqual({
      name: "Ejiro",
      title: "Head of Poultry",
      bio: "Twenty years with layers.",
      specialties: ["Layers", "Brooding"],
    });
    expect(photo).toBeUndefined();
  });

  it("uploads a photo with the save", async () => {
    const form = await openInstructorEditor();
    const photo = png();

    await userEvent.upload(within(form).getByLabelText(/^photo/i), photo);
    await userEvent.click(within(form).getByRole("button", { name: /save profile/i }));

    await waitFor(() => expect(admin.updateInstructor).toHaveBeenCalled());
    expect(admin.updateInstructor.mock.calls[0]![2]).toBe(photo);
  });

  it("refuses a file that is not a photograph", async () => {
    const form = await openInstructorEditor();

    await userEvent.upload(within(form).getByLabelText(/^photo/i), gif(), { applyAccept: false });
    await userEvent.click(within(form).getByRole("button", { name: /save profile/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/jpeg, png, webp or avif/i);
    expect(admin.updateInstructor).not.toHaveBeenCalled();
  });

  it("shows the server's refusal", async () => {
    admin.updateInstructor.mockRejectedValue(
      new ApiError("Upload a valid image.", 400, { photo: ["Upload a valid image."] }),
    );
    const form = await openInstructorEditor();

    await userEvent.upload(within(form).getByLabelText(/^photo/i), png());
    await userEvent.click(within(form).getByRole("button", { name: /save profile/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/valid image/i);
  });
});
