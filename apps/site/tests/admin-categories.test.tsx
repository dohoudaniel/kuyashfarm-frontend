import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";
import { expectAsksFirst } from "./confirm-delete";
import { abilitiesOf, appsOf } from "./accounts";

/**
 * The categories screen (Phase 6, CMS-2).
 *
 * The API always took a description, a photograph and a sort order for each
 * category, and the public category pages already show them, but the only
 * screen that reached categories was Settings, which is administrator-only,
 * and it offered nothing but a name. Staff could not write the words or set
 * the picture the shop displays.
 */

const admin = {
  listStaffCategories: vi.fn(),
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
};

vi.mock("@kuyash/api/admin", () =>
  Object.fromEntries(
    Object.keys(admin).map((key) => [
      key,
      (...args: unknown[]) => admin[key as keyof typeof admin](...args),
    ]),
  ),
);

let role = "STAFF";
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({
    isLoading: false,
    isAuthenticated: true,
    isBackOffice: true,
    user: { role, full_name: "Ada", abilities: abilitiesOf(role), apps: appsOf(role) },
  }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/admin/categories",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@kuyash/site-kit/notifications/NotificationBell", () => ({ NotificationBell: () => null }));

const CategoriesClient = (await import("@kuyash/backoffice/categories/CategoriesClient")).default;
const { AdminShell } = await import("@kuyash/backoffice/AdminShell");

const VEG = {
  id: "c1",
  name: "Vegetables",
  slug: "vegetables",
  description: "Picked this morning.",
  image: null,
  sort_order: 2,
  is_active: true,
  product_count: 4,
};

beforeEach(() => {
  vi.clearAllMocks();
  role = "STAFF";
  admin.listStaffCategories.mockResolvedValue([VEG]);
  admin.updateCategory.mockImplementation((_slug: string, input: object) =>
    Promise.resolve({ ...VEG, ...input }),
  );
});

async function openEditor() {
  render(<CategoriesClient />);
  await userEvent.click(await screen.findByRole("button", { name: /edit vegetables/i }));
  return screen.findByRole("form", { name: /edit vegetables/i });
}

describe("the categories screen", () => {
  it("is in the staff menu", () => {
    render(<AdminShell>page</AdminShell>);

    const links = screen.getAllByRole("link", { name: /categories/i });
    expect(links[0]).toHaveAttribute("href", "/admin/categories");
    expect(screen.queryByRole("link", { name: /settings/i })).not.toBeInTheDocument();
  });

  it("is open to staff, not only administrators", async () => {
    render(<CategoriesClient />);

    expect(await screen.findByText("Vegetables")).toBeInTheDocument();
    expect(screen.queryByText(/only an administrator/i)).not.toBeInTheDocument();
  });

  it("saves the description and sort order staff type", async () => {
    const form = await openEditor();

    const description = within(form).getByLabelText(/description/i);
    await userEvent.clear(description);
    await userEvent.type(description, "Grown without sprays.");
    const order = within(form).getByLabelText(/position/i);
    await userEvent.clear(order);
    await userEvent.type(order, "5");
    await userEvent.click(within(form).getByRole("button", { name: /save/i }));

    await waitFor(() => expect(admin.updateCategory).toHaveBeenCalled());
    const [slug, input, image] = admin.updateCategory.mock.calls[0];
    expect(slug).toBe("vegetables");
    expect(input).toEqual({ description: "Grown without sprays.", sort_order: 5 });
    expect(image).toBeUndefined();
    expect(await screen.findByText(/vegetables saved/i)).toBeInTheDocument();
  });

  it("uploads a photograph with the save", async () => {
    const form = await openEditor();
    const photo = new File([new Uint8Array(10)], "veg.png", { type: "image/png" });

    await userEvent.upload(within(form).getByLabelText(/photograph/i), photo);
    await userEvent.click(within(form).getByRole("button", { name: /save/i }));

    await waitFor(() => expect(admin.updateCategory).toHaveBeenCalled());
    expect(admin.updateCategory.mock.calls[0][2]).toBe(photo);
  });

  it("refuses a file that is not a photograph before sending it", async () => {
    const form = await openEditor();
    const gif = new File([new Uint8Array(10)], "veg.gif", { type: "image/gif" });

    await userEvent.upload(within(form).getByLabelText(/photograph/i), gif, {
      applyAccept: false,
    });
    await userEvent.click(within(form).getByRole("button", { name: /save/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/jpeg, png, webp or avif/i);
    expect(admin.updateCategory).not.toHaveBeenCalled();
  });

  it("shows the server's refusal of a photograph", async () => {
    admin.updateCategory.mockRejectedValue(
      new ApiError("Upload a valid image.", 400, { image: ["Upload a valid image."] }),
    );
    const form = await openEditor();

    await userEvent.upload(
      within(form).getByLabelText(/photograph/i),
      new File([new Uint8Array(10)], "veg.png", { type: "image/png" }),
    );
    await userEvent.click(within(form).getByRole("button", { name: /save/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/valid image/i);
  });

  it("surfaces a category that cannot be deleted", async () => {
    // Moved here from the Settings screen tests with the controls themselves.
    admin.deleteCategory.mockRejectedValue(
      new ApiError("Products are still in this category.", 400),
    );
    render(<CategoriesClient />);

    await userEvent.click(await screen.findByRole("button", { name: /delete vegetables/i }));
    await userEvent.click(await screen.findByRole("button", { name: "Delete category" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/still in this category/i);
  });

  it("asks before deleting a category, and Cancel or Escape send nothing (BF-1)", async () => {
    admin.deleteCategory.mockResolvedValue(null);
    render(<CategoriesClient />);
    const button = await screen.findByRole("button", { name: /delete vegetables/i });

    await expectAsksFirst({
      open: () => userEvent.click(button),
      title: /delete this category/i,
      says: [/delete vegetables\? a category that still has products cannot be deleted/i],
      confirm: /delete category/i,
      call: admin.deleteCategory,
      args: ["vegetables"],
    });
    expect(await screen.findByText(/vegetables removed/i)).toBeInTheDocument();
  });

  it("names each Hide and Show button after its category (P8-F-11)", async () => {
    admin.listStaffCategories.mockResolvedValue([VEG, { ...VEG, id: "c2", name: "Fruit", slug: "fruit", is_active: false }]);
    render(<CategoriesClient />);

    expect(await screen.findByRole("button", { name: "Hide Vegetables" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show Fruit" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^(hide|show)$/i })).toBeNull();
  });

  it("adds a category by name", async () => {
    admin.createCategory.mockResolvedValue({ ...VEG, id: "c2", name: "Herbs", slug: "herbs" });
    render(<CategoriesClient />);

    await userEvent.type(await screen.findByLabelText(/new category/i), "Herbs");
    await userEvent.click(screen.getByRole("button", { name: /^add$/i }));

    await waitFor(() => expect(admin.createCategory).toHaveBeenCalledWith({ name: "Herbs" }));
  });
});
