import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readdirSync } from "node:fs";
import path from "node:path";

import { ApiError } from "@kuyash/api/client";
import { expectAsksFirst } from "./confirm-delete";
import { BUILT_IN_SERVICE_PAGES } from "@kuyash/site-kit/data/services-builtin";
import type { StaffShowcase } from "@kuyash/api/admin";
import type { ShowcaseRecord } from "@kuyash/api/showcase";
import { abilitiesOf, appsOf } from "./accounts";

/**
 * Services and projects in the back office (Phase 6, CMS-7).
 *
 * Staff start a draft for one of the eleven pages, fill in the blocks that
 * page shows, preview the real page with the draft, then publish. Deleting a
 * record brings the built-in page back.
 */

const admin = {
  listStaffShowcase: vi.fn(),
  createShowcase: vi.fn(),
  updateShowcase: vi.fn(),
  deleteShowcase: vi.fn(),
  uploadShowcaseImage: vi.fn(),
  deleteShowcaseImage: vi.fn(),
  listStaffCategories: vi.fn(),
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
  usePathname: () => "/admin/showcase",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@kuyash/site-kit/notifications/NotificationBell", () => ({ NotificationBell: () => null }));

const motionTags = new Map<string, (props: Record<string, unknown>) => unknown>();
vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: unknown }) => children,
  LazyMotion: ({ children }: { children: unknown }) => children,
  domAnimation: {},
  useInView: () => false,
  m: new Proxy(
    {},
    {
      get: (_target, tag: string) => {
        if (!motionTags.has(tag)) {
          motionTags.set(tag, (props: Record<string, unknown>) => props.children);
        }
        return motionTags.get(tag);
      },
    },
  ),
}));

const ShowcaseClient = (await import("@kuyash/backoffice/showcase/ShowcaseClient")).default;
const { AdminShell } = await import("@kuyash/backoffice/AdminShell");
const { SHOWCASE_PAGES, previewRecord } = await import("@kuyash/backoffice/showcase/catalogue");
const { BUILT_IN_PROJECT_CONTENT } = await import("@kuyash/site-kit/data/projects-builtin");

const IMAGE_ID = "11111111-1111-4111-8111-111111111111";

function record(overrides: Partial<StaffShowcase> = {}): StaffShowcase {
  return {
    id: "r1",
    kind: "SERVICE",
    slug: "poultry",
    title: "Poultry",
    summary: "",
    hero_image: null,
    hero_video_url: "",
    is_published: false,
    show_in_nav: true,
    sort_order: 0,
    stats: [],
    steps: [],
    items: [],
    faqs: [],
    shop_category: null,
    project_status: "",
    project_target: "",
    images: [],
    updated_at: "2026-12-07T10:00:00Z",
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  role = "STAFF";
  admin.listStaffShowcase.mockResolvedValue([record()]);
  admin.updateShowcase.mockResolvedValue(record());
  admin.createShowcase.mockResolvedValue(record());
  admin.deleteShowcase.mockResolvedValue(null);
  admin.uploadShowcaseImage.mockResolvedValue({ id: IMAGE_ID, image: null });
  admin.listStaffCategories.mockResolvedValue([
    category("poultry", "Poultry"),
    category("eggs", "Eggs"),
    category("old-stock", "Old stock", false),
  ]);
});

function category(slug: string, name: string, is_active = true) {
  return { id: slug, slug, name, description: "", image: null, sort_order: 0, is_active, product_count: 0 };
}

function project(overrides: Partial<StaffShowcase> = {}): StaffShowcase {
  return record({ id: "p1", kind: "PROJECT", slug: "water-factory", title: "Water factory", ...overrides });
}

async function openEditor(title = "Poultry") {
  render(<ShowcaseClient />);
  await userEvent.click(await screen.findByRole("button", { name: `Edit ${title}` }));
  return screen.findByRole("form", { name: `Edit ${title}` });
}

describe("the catalogue of pages", () => {
  it("names exactly the service and project pages that exist", () => {
    const folders = (dir: string) =>
      readdirSync(path.join(process.cwd(), "app", dir), { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort();

    const slugs = (kind: string) =>
      SHOWCASE_PAGES.filter((page) => page.kind === kind)
        .map((page) => page.slug)
        .sort();

    // Services and projects are one route each since Phase 7 step 4 (SP-3);
    // the catalogue lists their built-in pages.
    expect(folders("services")).toEqual(["[slug]"]);
    expect(slugs("SERVICE")).toEqual(BUILT_IN_SERVICE_PAGES.map((page) => page.slug).sort());
    expect(folders("projects")).toEqual(["[slug]"]);
    expect(slugs("PROJECT")).toEqual(BUILT_IN_PROJECT_CONTENT.map((p) => p.slug).sort());
  });

  it("gives the preview each item's photograph and none for an item without", () => {
    const preview = previewRecord(
      record({
        items: [{ name: "Eggs", image_id: IMAGE_ID }, { name: "Broilers" }],
        images: [{ id: IMAGE_ID, image: "https://api.example.invalid/media/eggs.webp" }],
      }),
    );

    expect(preview.items).toEqual([
      { name: "Eggs", text: "", image: "https://api.example.invalid/media/eggs.webp" },
      { name: "Broilers", text: "", image: null },
    ]);
  });
});

describe("the services and projects screen", () => {
  it("is headed with its name in the navigation, in words (BO-6)", async () => {
    render(<ShowcaseClient />);
    expect(await screen.findByRole("heading", { level: 1, name: "Services and projects" })).toBeInTheDocument();
  });

  it("is in the menu for staff", () => {
    render(<AdminShell>page</AdminShell>);
    expect(screen.getAllByRole("link", { name: /services and projects/i })[0]).toHaveAttribute(
      "href",
      "/admin/showcase",
    );
  });

  it("lists records with their state", async () => {
    admin.listStaffShowcase.mockResolvedValue([
      record(),
      record({
        id: "r2",
        kind: "PROJECT",
        slug: "water-factory",
        title: "Water Factory",
        is_published: true,
        show_in_nav: false,
        sort_order: 3,
      }),
    ]);
    render(<ShowcaseClient />);

    const water = (await screen.findByText("Water Factory")).closest("li")!;
    // The state is a status pill now (BO-4), then the position and menu.
    expect(within(water).getByText("Published")).toBeInTheDocument();
    expect(water).toHaveTextContent(/published position 3 · not in the menu/i);
    expect(within(screen.getByText("Poultry").closest("li")!).getByText("Draft")).toBeInTheDocument();
  });

  it("says a record is merged into the lists, not a replacement for them", async () => {
    render(<ShowcaseClient />);
    const [services, projects] = await screen.findAllByRole("note");

    expect(services).toHaveTextContent(/menu, footer and home page list every one of the services/i);
    expect(services).toHaveTextContent(/others keep their built-in entries/i);
    expect(projects).toHaveTextContent(/^the menu lists every one of the projects/i);
  });

  it("starts a draft, at its built-in position, only for a page that has no record yet", async () => {
    render(<ShowcaseClient />);
    const picker = await screen.findByLabelText(/start a record for/i);

    expect(within(picker).queryByRole("option", { name: /poultry/i })).not.toBeInTheDocument();
    await userEvent.selectOptions(picker, "livestock");
    await userEvent.click(screen.getByRole("button", { name: /start draft/i }));

    await waitFor(() =>
      expect(admin.createShowcase).toHaveBeenCalledWith({
        kind: "SERVICE",
        slug: "livestock",
        title: "Livestock",
        // Livestock's built-in place, so publishing it moves nothing.
        sort_order: 2,
      }),
    );
  });

  it("saves the hero and a new figure", async () => {
    const form = await openEditor();

    const title = within(form).getByLabelText(/^title/i);
    await userEvent.clear(title);
    await userEvent.type(title, "Birds raised by us");
    await userEvent.click(within(form).getByRole("button", { name: /add figure/i }));
    await userEvent.type(within(form).getByLabelText("Figure 1"), "9,999");
    await userEvent.type(within(form).getByLabelText("What it counts 1"), "Hens on lay");
    await userEvent.click(within(form).getByRole("button", { name: /^save$/i }));

    await waitFor(() => expect(admin.updateShowcase).toHaveBeenCalled());
    const [slug, input, hero] = admin.updateShowcase.mock.calls[0]!;
    expect(slug).toBe("poultry");
    expect(input).toMatchObject({
      title: "Birds raised by us",
      stats: [{ value: "9,999", label: "Hens on lay" }],
      steps: [],
      faqs: [],
    });
    expect(hero).toBeUndefined();
  });

  it("refuses an entry with a required field left blank", async () => {
    const form = await openEditor();

    await userEvent.click(within(form).getByRole("button", { name: /add step/i }));
    await userEvent.click(within(form).getByRole("button", { name: /^save$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/process steps, entry 1/i);
    expect(admin.updateShowcase).not.toHaveBeenCalled();
  });

  it("reorders and removes entries", async () => {
    admin.listStaffShowcase.mockResolvedValue([
      record({
        steps: [
          { title: "Hatch", text: "a" },
          { title: "Grow", text: "b" },
        ],
      }),
    ]);
    const form = await openEditor();

    await userEvent.click(within(form).getByRole("button", { name: "Move step 2 up" }));
    await userEvent.click(within(form).getByRole("button", { name: "Remove step 2" }));
    await userEvent.click(within(form).getByRole("button", { name: /^save$/i }));

    await waitFor(() => expect(admin.updateShowcase).toHaveBeenCalled());
    expect(admin.updateShowcase.mock.calls[0]![1].steps).toEqual([{ title: "Grow", text: "b" }]);
  });

  it("gives a product an uploaded photograph, and leaves the id out for the built-in one", async () => {
    admin.listStaffShowcase.mockResolvedValue([
      record({
        items: [{ name: "Eggs" }, { name: "Broilers", image_id: IMAGE_ID }],
        images: [{ id: IMAGE_ID, image: null }],
      }),
    ]);
    const form = await openEditor();

    await userEvent.selectOptions(within(form).getByLabelText("Photograph 1"), IMAGE_ID);
    await userEvent.selectOptions(within(form).getByLabelText("Photograph 2"), "");
    await userEvent.click(within(form).getByRole("button", { name: /^save$/i }));

    await waitFor(() => expect(admin.updateShowcase).toHaveBeenCalled());
    expect(admin.updateShowcase.mock.calls[0]![1].items).toEqual([
      { name: "Eggs", text: undefined, image_id: IMAGE_ID },
      { name: "Broilers", text: undefined },
    ]);
  });

  it("uploads a product photograph", async () => {
    await openEditor();
    const file = new File(["x"], "eggs.webp", { type: "image/webp" });

    await userEvent.upload(screen.getByLabelText(/add a photograph/i), file);

    await waitFor(() => expect(admin.uploadShowcaseImage).toHaveBeenCalledWith("poultry", file));
  });

  it("shows the server's refusal to delete a photograph a product uses", async () => {
    admin.listStaffShowcase.mockResolvedValue([
      record({ items: [{ name: "Eggs", image_id: IMAGE_ID }], images: [{ id: IMAGE_ID, image: null }] }),
    ]);
    admin.deleteShowcaseImage.mockRejectedValue(
      new ApiError("An item on this page uses this photograph. Change the item first.", 400),
    );
    await openEditor();

    await userEvent.click(screen.getByRole("button", { name: /delete uploaded photograph 1/i }));
    await userEvent.click(await screen.findByRole("button", { name: "Delete photograph" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/change the item first/i);
  });

  it("asks before deleting a product photograph, and Cancel or Escape send nothing (BF-1)", async () => {
    admin.listStaffShowcase.mockResolvedValue([record({ images: [{ id: IMAGE_ID, image: null }] })]);
    admin.deleteShowcaseImage.mockResolvedValue(null);
    await openEditor();
    const button = screen.getByRole("button", { name: /delete uploaded photograph 1/i });

    await expectAsksFirst({
      open: () => userEvent.click(button),
      title: /delete this photograph/i,
      says: [/delete uploaded photograph 1\? a photograph a product uses cannot be deleted/i],
      confirm: /^delete photograph$/i,
      call: admin.deleteShowcaseImage,
      args: ["poultry", IMAGE_ID],
    });
    expect(admin.deleteShowcase).not.toHaveBeenCalled();
    expect(admin.updateShowcase).not.toHaveBeenCalled();
  });

  // Owner, 25 December 2026: the seven designed pages show every section, so
  // the editor offers every section on each (it used to offer fish farming
  // its steps only).
  it.each(SHOWCASE_PAGES.map((page) => [page.slug, page.kind] as const))(
    "offers every section on %s, and the page shows each one",
    async (slug, kind) => {
      admin.listStaffShowcase.mockResolvedValue([
        record({
          slug, kind, title: "The page",
          stats: [{ value: "4,321", label: "Figure entered" }],
          steps: [{ title: "Step entered", text: "Step words" }],
          items: [{ name: "Item entered", text: "Item words" }],
          faqs: [{ question: "Question entered?", answer: "Answer entered." }],
        }),
      ]);
      const form = await openEditor("The page");
      for (const add of [/add figure/i, /add step/i, /add product/i, /add question/i]) {
        expect(within(form).getByRole("button", { name: add })).toBeInTheDocument();
      }
      expect(screen.getByRole("region", { name: /product photographs/i })).toBeInTheDocument();

      await userEvent.click(within(form).getByRole("button", { name: /preview/i }));
      const preview = await screen.findByRole("region", { name: /^preview$/i });
      // The first preview loads the page's code, which can take over a second.
      await within(preview).findByRole("heading", { level: 1, name: "The page" }, { timeout: 4000 });
      for (const words of ["Figure entered", "Step entered", "Item entered", "Question entered?"]) {
        expect(preview).toHaveTextContent(words);
      }
    },
  );

  it("says what a page leaves out of a section", async () => {
    admin.listStaffShowcase.mockResolvedValue([
      record({ slug: "groundnut-oil-production", title: "Groundnut" }),
      record({ id: "r2", slug: "paper-crate-manufacturing", title: "Crates" }),
    ]);
    expect(await openEditor("Groundnut")).toHaveTextContent(/pack sizes.*photographs are not shown/i);
    await userEvent.click(screen.getByRole("button", { name: "Edit Crates" }));
    expect(await screen.findByRole("form", { name: "Edit Crates" })).toHaveTextContent(/shows the first figure only/i);
  });

  it("previews the real page with unsaved changes", async () => {
    const form = await openEditor();

    const title = within(form).getByLabelText(/^title/i);
    await userEvent.clear(title);
    await userEvent.type(title, "Unsaved poultry title");
    await userEvent.click(within(form).getByRole("button", { name: /preview/i }));

    const preview = await screen.findByRole("region", { name: /^preview$/i });
    expect(
      await within(preview).findByRole("heading", { level: 1, name: "Unsaved poultry title" }),
    ).toBeInTheDocument();
    expect(admin.updateShowcase).not.toHaveBeenCalled();
  });

  it("publishes and unpublishes", async () => {
    render(<ShowcaseClient />);

    await userEvent.click(await screen.findByRole("button", { name: /^publish$/i }));

    await waitFor(() =>
      expect(admin.updateShowcase).toHaveBeenCalledWith("poultry", { is_published: true }),
    );
  });

  it("deletes a record only after confirming in a dialog; Cancel deletes nothing", async () => {
    render(<ShowcaseClient />);
    const button = await screen.findByRole("button", { name: /delete poultry/i });

    await userEvent.click(button);
    let dialog = screen.getByRole("dialog", { name: "Delete record" });
    expect(dialog).toHaveTextContent(
      /Its words and photographs are lost and the page goes back to its built-in content\./,
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(admin.deleteShowcase).not.toHaveBeenCalled();

    await userEvent.click(button);
    dialog = screen.getByRole("dialog", { name: "Delete record" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete record" }));
    await waitFor(() => expect(admin.deleteShowcase).toHaveBeenCalledWith("poultry"));
  });
});

describe("the record form's kind-specific fields (SP-7)", () => {
  it("gives a service a shop category from the active categories, and sends it on save", async () => {
    const form = await openEditor();
    const select = within(form).getByLabelText("Shop category");

    await waitFor(() => expect(within(select).getByRole("option", { name: "Eggs" })).toBeInTheDocument());
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual(["None", "Poultry", "Eggs"]);
    expect(within(form).queryByLabelText("Status")).not.toBeInTheDocument();
    expect(within(form).queryByLabelText(/^target/i)).not.toBeInTheDocument();

    await userEvent.selectOptions(select, "eggs");
    await userEvent.click(within(form).getByRole("button", { name: /^save$/i }));

    await waitFor(() => expect(admin.updateShowcase).toHaveBeenCalled());
    const input = admin.updateShowcase.mock.calls[0]![1];
    expect(input.shop_category).toBe("eggs");
    expect(input).not.toHaveProperty("project_status");
    expect(input).not.toHaveProperty("project_target");
  });

  it("sends null for a service with no shop category", async () => {
    admin.listStaffShowcase.mockResolvedValue([record({ shop_category: "poultry" })]);
    const form = await openEditor();
    const select = within(form).getByLabelText("Shop category");

    await waitFor(() => expect(select).toHaveValue("poultry"));
    await userEvent.selectOptions(select, "");
    await userEvent.click(within(form).getByRole("button", { name: /^save$/i }));

    await waitFor(() => expect(admin.updateShowcase).toHaveBeenCalled());
    expect(admin.updateShowcase.mock.calls[0]![1].shop_category).toBeNull();
  });

  it("gives a project a status and a target, and sends them on save", async () => {
    admin.listStaffShowcase.mockResolvedValue([project({ project_status: "PLANNING" })]);
    const form = await openEditor("Water factory");
    const status = within(form).getByLabelText("Status");
    const target = within(form).getByLabelText(/^target/i);

    expect(within(status).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Not set",
      "Planning",
      "Design",
      "Building",
      "Open",
    ]);
    expect(status).toHaveValue("PLANNING");
    expect(target).toHaveAttribute("maxLength", "60");
    expect(within(form).queryByLabelText("Shop category")).not.toBeInTheDocument();
    expect(admin.listStaffCategories).not.toHaveBeenCalled();

    await userEvent.selectOptions(status, "BUILDING");
    await userEvent.type(target, "Late 2027");
    await userEvent.click(within(form).getByRole("button", { name: /^save$/i }));

    await waitFor(() => expect(admin.updateShowcase).toHaveBeenCalled());
    const input = admin.updateShowcase.mock.calls[0]![1];
    expect(input).toMatchObject({ project_status: "BUILDING", project_target: "Late 2027" });
    expect(input).not.toHaveProperty("shop_category");
  });

  it("offers every project block, since the template shows them all", async () => {
    admin.listStaffShowcase.mockResolvedValue([project()]);
    const form = await openEditor("Water factory");

    for (const name of [/add figure/i, /add step/i, /add product/i, /add question/i]) {
      expect(within(form).getByRole("button", { name })).toBeInTheDocument();
    }
  });

  it("says stats appear exactly as entered", async () => {
    const form = await openEditor();

    expect(
      within(form).getByText(/stats appear exactly as entered; enter only numbers the farm stands behind\./i),
    ).toBeInTheDocument();
  });

  it("previews a project with its unsaved status and target", async () => {
    admin.listStaffShowcase.mockResolvedValue([project()]);
    const form = await openEditor("Water factory");

    await userEvent.selectOptions(within(form).getByLabelText("Status"), "OPEN");
    await userEvent.type(within(form).getByLabelText(/^target/i), "Now selling");
    await userEvent.click(within(form).getByRole("button", { name: /preview/i }));

    const preview = await screen.findByRole("region", { name: /^preview$/i });
    expect(await within(preview).findByText("Open")).toBeInTheDocument();
    expect(within(preview).getByText("Target: Now selling")).toBeInTheDocument();
    expect(admin.updateShowcase).not.toHaveBeenCalled();
  });
});

describe("the preview of a service (SP-3)", () => {
  it("draws a service record with a new address through the one template", async () => {
    const { ShowcasePreview } = await import("@kuyash/backoffice/showcase/ShowcasePreview");
    const draft = {
      ...record({ slug: "honey", title: "Honey", summary: "Honey from our hives. More to come." }),
      shop_category: null,
    } as unknown as ShowcaseRecord;
    render(<ShowcasePreview record={draft} />);

    const preview = screen.getByRole("region", { name: /^preview$/i });
    expect(await within(preview).findByRole("heading", { level: 1, name: "Honey" })).toBeInTheDocument();
    expect(screen.queryByText(/has no preview/i)).not.toBeInTheDocument();
  });
});
