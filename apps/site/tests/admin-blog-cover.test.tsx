import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";

/**
 * Blog cover photographs (Phase 6, CMS-3).
 *
 * The form had a "Cover image URL" box: staff had to host a picture somewhere
 * and paste its address, and any host not listed in next.config.ts rendered
 * blank. They now upload one with the post. Older posts that only have a
 * pasted URL keep it, and can still correct it, until somebody uploads.
 */

const createPost = vi.fn();
const updatePost = vi.fn();
vi.mock("@kuyash/api/admin", async () => {
  const actual = await vi.importActual<typeof import("@kuyash/api/admin")>("@kuyash/api/admin");
  return {
    POST_CATEGORIES: actual.POST_CATEGORIES,
    createPost: (...a: unknown[]) => createPost(...a),
    updatePost: (...a: unknown[]) => updatePost(...a),
  };
});

const { PostForm } = await import("@kuyash/backoffice/blog/PostForm");

const EXISTING = {
  id: "p1",
  title: "Harvest notes from the north field",
  slug: "harvest-notes",
  excerpt: "What came in this week and what we would change next time.",
  body: "",
  content: { version: 1 as const, blocks: [] },
  content_images: {},
  category: "CROPS",
  cover_image: "",
  cover_photo: null,
  cover_url: null,
  author_name: "Farm team",
  author_role: "",
  read_minutes: 4,
  is_featured: false,
  is_popular: false,
  published_at: null,
};

const png = () => new File([new Uint8Array(10)], "cover.png", { type: "image/png" });

beforeEach(() => {
  vi.clearAllMocks();
  updatePost.mockImplementation((slug: string) => Promise.resolve({ ...EXISTING, slug }));
  createPost.mockResolvedValue(EXISTING);
});

describe("the post form's heading (VR-6)", () => {
  // While a post is written the form is the whole screen, so its heading is
  // the page's h1; it was an h2 under no h1.
  it("is the page's h1, for a new post and for an edit", () => {
    const { unmount } = render(<PostForm onSaved={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole("heading", { level: 1, name: "New post" })).toBeInTheDocument();
    unmount();
    render(<PostForm post={EXISTING} onSaved={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole("heading", { level: 1, name: /^Edit/ })).toBeInTheDocument();
  });
});

describe("the post form's cover", () => {
  it("uploads a photograph with the save", async () => {
    render(<PostForm post={EXISTING} onSaved={vi.fn()} onCancel={vi.fn()} />);

    const photo = png();
    await userEvent.upload(screen.getByLabelText(/cover photograph/i), photo);
    await userEvent.click(screen.getByRole("button", { name: /^save( changes)?$/i }));

    await waitFor(() => expect(updatePost).toHaveBeenCalled());
    expect(updatePost.mock.calls[0]![0]).toBe("harvest-notes");
    expect(updatePost.mock.calls[0]![2]).toBe(photo);
  });

  it("sends a new post's photograph with the create", async () => {
    render(<PostForm onSaved={vi.fn()} onCancel={vi.fn()} />);

    await userEvent.type(screen.getByLabelText(/^title/i), "Fish ponds in the dry season");
    await userEvent.type(
      screen.getByLabelText(/^excerpt/i),
      "Keeping the water right when the rains stop.",
    );
    await userEvent.type(screen.getByLabelText(/^author\s*\*?$/i), "Farm team");
    const photo = png();
    await userEvent.upload(screen.getByLabelText(/cover photograph/i), photo);
    await userEvent.click(screen.getByRole("button", { name: /^save( changes)?$/i }));

    await waitFor(() => expect(createPost).toHaveBeenCalled());
    expect(createPost.mock.calls[0]![1]).toBe(photo);
  });

  it("saves without a photograph when none is chosen", async () => {
    render(<PostForm post={EXISTING} onSaved={vi.fn()} onCancel={vi.fn()} />);

    await userEvent.click(screen.getByRole("button", { name: /^save( changes)?$/i }));

    await waitFor(() => expect(updatePost).toHaveBeenCalled());
    expect(updatePost.mock.calls[0]![2]).toBeUndefined();
  });

  it("refuses a file that is not a photograph before sending it", async () => {
    render(<PostForm post={EXISTING} onSaved={vi.fn()} onCancel={vi.fn()} />);

    await userEvent.upload(
      screen.getByLabelText(/cover photograph/i),
      new File([new Uint8Array(10)], "c.gif", { type: "image/gif" }),
      { applyAccept: false },
    );
    await userEvent.click(screen.getByRole("button", { name: /^save( changes)?$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/jpeg, png, webp or avif/i);
    expect(updatePost).not.toHaveBeenCalled();
  });

  it("shows the server's refusal of the photograph", async () => {
    updatePost.mockRejectedValue(
      new ApiError("Upload a valid image.", 400, { cover_photo: ["Upload a valid image."] }),
    );
    render(<PostForm post={EXISTING} onSaved={vi.fn()} onCancel={vi.fn()} />);

    await userEvent.upload(screen.getByLabelText(/cover photograph/i), png());
    await userEvent.click(screen.getByRole("button", { name: /^save( changes)?$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/valid image/i);
  });

  it("no longer asks a new post for an image address", () => {
    render(<PostForm onSaved={vi.fn()} onCancel={vi.fn()} />);

    expect(screen.queryByLabelText(/image url|image address/i)).not.toBeInTheDocument();
  });

  it("keeps an older post's pasted address editable until a photograph replaces it", () => {
    render(
      <PostForm
        post={{ ...EXISTING, cover_image: "https://kuyashfarm.com/old.jpg" }}
        onSaved={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    expect(screen.getByLabelText(/image address/i)).toHaveValue("https://kuyashfarm.com/old.jpg");
  });
});
