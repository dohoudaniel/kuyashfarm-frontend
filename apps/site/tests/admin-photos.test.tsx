import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";
import type { StaffPhotoSlot, StaffSitePhoto } from "@kuyash/api/admin";
import { placesByPage } from "@kuyash/site-kit/site-photos/registry";

/**
 * Photos in the back office (CMS-8): upload to the library with alt text,
 * choose a library photograph for a place, go back to the built-in one, and
 * a photograph a place uses cannot be deleted.
 */

const admin = vi.hoisted(() => ({
  listSitePhotos: vi.fn(),
  listPhotoSlots: vi.fn(),
  uploadSitePhoto: vi.fn(),
  updateSitePhoto: vi.fn(),
  deleteSitePhoto: vi.fn(),
  choosePhotoForPlace: vi.fn(),
  clearPlace: vi.fn(),
}));

vi.mock("@kuyash/api/admin", () =>
  Object.fromEntries(
    Object.keys(admin).map((key) => [
      key,
      (...args: unknown[]) => admin[key as keyof typeof admin](...args),
    ]),
  ),
);

import PhotosClient from "@kuyash/backoffice/photos/PhotosClient";

const LISTED = placesByPage().flatMap((g) => g.places);
const PLACE = LISTED[0];

const GOATS: StaffSitePhoto = {
  id: "11111111-1111-4111-8111-111111111111",
  image: "https://abcd.supabase.co/storage/v1/object/public/site-media/site/goats.webp",
  url: "https://abcd.supabase.co/storage/v1/object/public/site-media/site/goats.webp",
  alt_text: "Goats grazing in a paddock",
  label: "Goats",
  width: 1600,
  height: 900,
  slots: [],
  slot_count: 0,
  created_at: "2026-12-08T00:00:00Z",
};

/** Open a page's section of the Places list, as staff would. */
async function openPage(page: string) {
  const summary = (await screen.findAllByText(page, { selector: "summary, summary *" }))[0].closest("summary")!;
  await userEvent.setup().click(summary);
}

function photoFile(): File {
  return new File([new Uint8Array([1, 2, 3])], "hens.webp", { type: "image/webp" });
}

beforeEach(() => {
  Object.values(admin).forEach((fn) => fn.mockReset());
  admin.listSitePhotos.mockResolvedValue([GOATS]);
  admin.listPhotoSlots.mockResolvedValue([] as StaffPhotoSlot[]);
});

describe("the library", () => {
  it("is headed with its name in the navigation, Site photos (BO-6)", async () => {
    render(<PhotosClient />);
    expect(await screen.findByRole("heading", { level: 1, name: "Site photos" })).toBeInTheDocument();
  });

  it("uploads a photograph with its alt text and label", async () => {
    admin.uploadSitePhoto.mockResolvedValue(GOATS);
    render(<PhotosClient />);
    const user = userEvent.setup();

    await user.upload(await screen.findByLabelText("Photograph"), photoFile());
    await user.type(screen.getByLabelText(/Alt text \(what it shows\)/), "Hens in the laying house");
    await user.type(screen.getByLabelText(/Label \(optional/), "Hens");
    await user.click(screen.getByRole("button", { name: /Upload/ }));

    await waitFor(() => expect(admin.uploadSitePhoto).toHaveBeenCalled());
    const [file, input] = admin.uploadSitePhoto.mock.calls[0];
    expect((file as File).name).toBe("hens.webp");
    expect(input).toEqual({ alt_text: "Hens in the laying house", label: "Hens" });
  });

  it("refuses an upload without alt text, before asking the server", async () => {
    render(<PhotosClient />);
    const user = userEvent.setup();

    await user.upload(await screen.findByLabelText("Photograph"), photoFile());
    await user.click(screen.getByRole("button", { name: /Upload/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/what the photograph shows/);
    expect(admin.uploadSitePhoto).not.toHaveBeenCalled();
  });

  it("edits a photograph's alt text", async () => {
    admin.updateSitePhoto.mockResolvedValue(GOATS);
    render(<PhotosClient />);
    const user = userEvent.setup();

    const field = await screen.findByDisplayValue("Goats grazing in a paddock");
    await user.clear(field);
    await user.type(field, "Goats at a feeder");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(admin.updateSitePhoto).toHaveBeenCalledWith(GOATS.id, {
        alt_text: "Goats at a feeder",
        label: "Goats",
      }),
    );
  });

  it("will not delete a photograph a place uses, and says where it is used", async () => {
    admin.listSitePhotos.mockResolvedValue([{ ...GOATS, slots: [PLACE.key], slot_count: 1 }]);
    render(<PhotosClient />);

    expect(await screen.findByRole("button", { name: "Delete Goats" })).toBeDisabled();
    expect(screen.getByText(new RegExp(`Used in 1 place: ${PLACE.key.replace(/\./g, "\\.")}`))).toBeInTheDocument();
  });

  it("deletes a photograph only after confirming in a dialog; Cancel deletes nothing", async () => {
    admin.deleteSitePhoto.mockResolvedValue(undefined);
    render(<PhotosClient />);
    const user = userEvent.setup();
    const button = await screen.findByRole("button", { name: "Delete Goats" });

    await user.click(button);
    let dialog = screen.getByRole("dialog", { name: "Delete photo" });
    expect(dialog).toHaveTextContent("Delete “Goats” from the library?");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(admin.deleteSitePhoto).not.toHaveBeenCalled();

    await user.click(button);
    dialog = screen.getByRole("dialog", { name: "Delete photo" });
    await user.click(within(dialog).getByRole("button", { name: "Delete photo" }));
    await waitFor(() => expect(admin.deleteSitePhoto).toHaveBeenCalledWith(GOATS.id));
  });

  it("shows the server's refusal when a delete is refused", async () => {
    admin.deleteSitePhoto.mockRejectedValue(
      new ApiError("This photograph is used by about.hero.", 400),
    );
    render(<PhotosClient />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Delete Goats" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete photo" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("used by about.hero");
  });
});

describe("places", () => {
  it("lists every page, and a page's places say they show the built-in photograph", async () => {
    render(<PhotosClient />);

    expect(await screen.findByText(new RegExp(`0 of ${LISTED.length} places`))).toBeInTheDocument();
    expect(screen.queryByText(/Built-in photograph/)).not.toBeInTheDocument();

    await openPage(PLACE.page);

    const onPage = LISTED.filter((p) => p.page === PLACE.page);
    expect(await screen.findAllByText(/Built-in photograph/)).toHaveLength(onPage.length);
  });

  it("chooses a library photograph for a place", async () => {
    admin.choosePhotoForPlace.mockResolvedValue({});
    render(<PhotosClient />);
    await openPage(PLACE.page);

    const select = await screen.findByLabelText(`Photograph for ${PLACE.page}: ${PLACE.label}`);
    await userEvent.setup().selectOptions(select, GOATS.id);

    await waitFor(() => expect(admin.choosePhotoForPlace).toHaveBeenCalledWith(PLACE.key, GOATS.id));
  });

  it("brings back the built-in photograph", async () => {
    admin.listPhotoSlots.mockResolvedValue([
      { key: PLACE.key, photo: GOATS.id, image: GOATS.url, alt_text: GOATS.alt_text },
    ]);
    admin.clearPlace.mockResolvedValue(null);
    render(<PhotosClient />);
    await openPage(PLACE.page);

    const row = (await screen.findByText(new RegExp(`Library: ${GOATS.alt_text}`))).closest("li")!;
    await userEvent.setup().click(within(row).getByRole("button", { name: "Use the built-in photograph" }));

    await waitFor(() => expect(admin.clearPlace).toHaveBeenCalledWith(PLACE.key));
  });
});

describe("uploading straight into a place", () => {
  const name = () => `Upload a photograph for ${PLACE.page}: ${PLACE.label}`;

  it("offers an upload on every place, even with an empty library", async () => {
    admin.listSitePhotos.mockResolvedValue([]);
    render(<PhotosClient />);
    await openPage(PLACE.page);
    const button = await screen.findByRole("button", { name: name() });
    expect(button).toBeEnabled();
    // The picker says why it is empty instead of sending staff elsewhere.
    expect(screen.getByLabelText(`Photograph for ${PLACE.page}: ${PLACE.label}`)).toHaveTextContent(
      "Library is empty",
    );
  });

  it("uploads the photograph with its alt text and uses it for the place, in one step", async () => {
    admin.listSitePhotos.mockResolvedValue([]);
    admin.uploadSitePhoto.mockResolvedValue(GOATS);
    admin.choosePhotoForPlace.mockResolvedValue({});
    render(<PhotosClient />);
    await openPage(PLACE.page);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: name() }));
    const form = screen.getByRole("form", { name: name() });
    const file = photoFile();
    await user.upload(within(form).getByLabelText("New photograph"), file);
    await user.type(within(form).getByLabelText("What it shows"), "  Goats grazing in a paddock  ");
    await user.click(within(form).getByRole("button", { name: "Upload and use" }));

    await waitFor(() =>
      expect(admin.uploadSitePhoto).toHaveBeenCalledWith(file, { alt_text: "Goats grazing in a paddock", label: "" }),
    );
    await waitFor(() => expect(admin.choosePhotoForPlace).toHaveBeenCalledWith(PLACE.key, GOATS.id));
    expect(await screen.findByRole("status")).toHaveTextContent(`${PLACE.page}: ${PLACE.label} updated`);
  });

  it("asks for the file and for what it shows before calling the server", async () => {
    render(<PhotosClient />);
    await openPage(PLACE.page);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: name() }));
    const form = screen.getByRole("form", { name: name() });
    await user.click(within(form).getByRole("button", { name: "Upload and use" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Choose a photograph to upload.");

    await user.upload(within(form).getByLabelText("New photograph"), photoFile());
    await user.type(within(form).getByLabelText("What it shows"), "   ");
    await user.click(within(form).getByRole("button", { name: "Upload and use" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Say what the photograph shows (alt text).");
    expect(admin.uploadSitePhoto).not.toHaveBeenCalled();
  });

  it("shows the server's refusal inside the place's form", async () => {
    admin.uploadSitePhoto.mockRejectedValue(new ApiError("Upload a JPEG, PNG or WebP photograph.", 400));
    render(<PhotosClient />);
    await openPage(PLACE.page);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: name() }));
    const form = screen.getByRole("form", { name: name() });
    await user.upload(within(form).getByLabelText("New photograph"), photoFile());
    await user.type(within(form).getByLabelText("What it shows"), "Goats");
    await user.click(within(form).getByRole("button", { name: "Upload and use" }));
    expect(await within(form).findByRole("alert")).toHaveTextContent("Upload a JPEG, PNG or WebP photograph.");
    expect(admin.choosePhotoForPlace).not.toHaveBeenCalled();
  });

  it("closes the form on Cancel without uploading", async () => {
    render(<PhotosClient />);
    await openPage(PLACE.page);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: name() }));
    await user.click(within(screen.getByRole("form", { name: name() })).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("form", { name: name() })).not.toBeInTheDocument();
    expect(admin.uploadSitePhoto).not.toHaveBeenCalled();
  });
});
