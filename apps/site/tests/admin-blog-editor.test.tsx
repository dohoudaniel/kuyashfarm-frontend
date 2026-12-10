import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * The post form's visual editor (spec 20, FE-2 and FE-3).
 *
 * The plain "Body" textarea is gone. The form edits blocks, saves `content`
 * and nothing else about the words (no body, no read time: the server works
 * both out), and a picture goes in only with alt text, after it uploads.
 */

const createPost = vi.fn();
const updatePost = vi.fn();
const uploadBlogImage = vi.fn();
vi.mock("@kuyash/api/admin", async () => {
  const actual = await vi.importActual<typeof import("@kuyash/api/admin")>("@kuyash/api/admin");
  return {
    POST_CATEGORIES: actual.POST_CATEGORIES,
    createPost: (...a: unknown[]) => createPost(...a),
    updatePost: (...a: unknown[]) => updatePost(...a),
    uploadBlogImage: (...a: unknown[]) => uploadBlogImage(...a),
  };
});

const { PostForm } = await import("@kuyash/backoffice/blog/PostForm");

const CONTENT = {
  version: 1 as const,
  blocks: [
    { type: "heading" as const, level: 2 as const, text: [{ text: "Why soil comes first" }] },
    {
      type: "paragraph" as const,
      text: [{ text: "Healthy soil holds " }, { text: "twice", marks: ["bold" as const] }, { text: " the water." }],
    },
    { type: "image" as const, image: "img-1", alt: "Maize rows", caption: "June." },
  ],
};

const EXISTING = {
  id: "p1",
  title: "Harvest notes from the north field",
  slug: "harvest-notes",
  excerpt: "What came in this week and what we would change next time.",
  body: "Why soil comes first\n\nHealthy soil holds twice the water.",
  content: CONTENT,
  content_images: { "img-1": { url: "https://api.example.invalid/media/blog/body/a.png", width: 120, height: 80 } },
  category: "CROPS",
  cover_image: "",
  cover_photo: null,
  cover_url: null,
  author_name: "Farm team",
  author_role: "",
  read_minutes: 1,
  is_featured: false,
  is_popular: false,
  published_at: null,
};

const png = () => new File([new Uint8Array(10)], "maize.png", { type: "image/png" });

async function editorReady() {
  return await screen.findByTestId("blog-editor");
}

beforeEach(() => {
  vi.clearAllMocks();
  updatePost.mockImplementation(async (_slug, input) => ({ ...EXISTING, ...input }));
  createPost.mockImplementation(async (input) => ({ ...EXISTING, ...input }));
});

describe("the post form's editor", () => {
  it("replaces the body textarea and the read-time box", async () => {
    render(<PostForm onSaved={vi.fn()} onCancel={vi.fn()} />);
    await editorReady();

    expect(screen.queryByLabelText(/^body$/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/read time/i)).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Content" })).toBeInTheDocument();
    expect(screen.getByText(/about 1 minute to read/i)).toBeInTheDocument();
  });

  it("names every toolbar control", async () => {
    render(<PostForm onSaved={vi.fn()} onCancel={vi.fn()} />);
    await editorReady();

    const toolbar = screen.getByRole("toolbar", { name: "Formatting" });
    for (const name of [
      "Heading",
      "Subheading",
      "Bold",
      "Italic",
      "Link",
      "Bulleted list",
      "Numbered list",
      "Quote",
      "Picture",
      "Divider",
      "Undo",
      "Redo",
    ]) {
      expect(within(toolbar).getByRole("button", { name })).toBeInTheDocument();
    }
    expect(within(toolbar).getByRole("button", { name: "Bold" })).toHaveAttribute("aria-pressed", "false");
  });

  it("shows an existing post's blocks and saves them as content only", async () => {
    render(<PostForm post={EXISTING} onSaved={vi.fn()} onCancel={vi.fn()} />);
    const editor = await editorReady();

    expect(within(editor).getByRole("heading", { level: 2, name: "Why soil comes first" })).toBeInTheDocument();
    expect(within(editor).getByRole("img", { name: "Maize rows" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(updatePost).toHaveBeenCalled());
    const payload = updatePost.mock.calls[0]![1] as Record<string, unknown>;
    expect(payload.content).toEqual(CONTENT);
    expect(payload).not.toHaveProperty("body");
    expect(payload).not.toHaveProperty("read_minutes");
  });

  it("asks for alt text before a picture is uploaded and inserted", async () => {
    uploadBlogImage.mockResolvedValue({
      id: "img-2",
      url: "https://api.example.invalid/media/blog/body/b.png",
      width: 120,
      height: 80,
    });
    render(<PostForm onSaved={vi.fn()} onCancel={vi.fn()} />);
    const editor = await editorReady();

    await userEvent.upload(screen.getByLabelText("Choose a picture for the post"), png());
    const insert = await screen.findByRole("button", { name: "Insert picture" });

    await userEvent.click(insert);
    expect(await screen.findByText(/describe the picture for people/i)).toBeInTheDocument();
    expect(uploadBlogImage).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText(/describe the picture/i), "Young maize");
    await userEvent.type(screen.getByLabelText(/caption/i), "Planted in May.");
    await userEvent.click(screen.getByRole("button", { name: "Insert picture" }));

    await waitFor(() => expect(within(editor).getByRole("img", { name: "Young maize" })).toBeInTheDocument());
    expect(uploadBlogImage).toHaveBeenCalledTimes(1);

    await userEvent.type(screen.getByLabelText(/^title/i), "Planting maize in May");
    await userEvent.type(
      screen.getByLabelText(/excerpt/i),
      "What we planted this month, and why the rains decided when.",
    );
    await userEvent.type(screen.getByLabelText(/^author(?!.s role)/i), "Farm team");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(createPost).toHaveBeenCalled());
    const payload = createPost.mock.calls[0]![0] as { content: { blocks: unknown[] } };
    expect(payload.content.blocks).toContainEqual({
      type: "image",
      image: "img-2",
      alt: "Young maize",
      caption: "Planted in May.",
    });
  });

  it("refuses a file that is not a photograph before uploading", async () => {
    render(<PostForm onSaved={vi.fn()} onCancel={vi.fn()} />);
    await editorReady();

    const pdf = new File([new Uint8Array(10)], "notes.pdf", { type: "application/pdf" });
    await userEvent.upload(screen.getByLabelText("Choose a picture for the post"), pdf, { applyAccept: false });

    expect(await screen.findByRole("alert")).toHaveTextContent(/jpeg, png, webp or avif/i);
    expect(screen.queryByRole("button", { name: "Insert picture" })).not.toBeInTheDocument();
  });

  it("refuses an unsafe link address and says why", async () => {
    render(<PostForm post={EXISTING} onSaved={vi.fn()} onCancel={vi.fn()} />);
    await editorReady();

    await userEvent.click(screen.getByRole("button", { name: "Link" }));
    await userEvent.type(screen.getByLabelText("Link address"), "javascript:alert(1)");
    await userEvent.click(screen.getByRole("button", { name: "Apply link" }));

    expect(screen.getByText(/starting with https:\/\/, mailto:, tel: or \//i)).toBeInTheDocument();
  });
});
