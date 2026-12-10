"use client";

/**
 * The back office's visual editor for a post (spec 20, FE-2).
 *
 * Tiptap, limited by `lib/blog-editor-schema.ts` to what the API's block
 * format can hold. Every change is converted with `fromTiptap` and handed up
 * as blocks; the browser never turns the post into HTML to send (FE-3).
 *
 * Links and pictures open a small panel under the toolbar rather than a
 * browser prompt: a prompt cannot say why an address was refused, and a
 * picture needs its alt text before it goes in, not after.
 */

import { useId, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import {
  Bold,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Undo2,
  type LucideIcon,
} from "lucide-react";

import { BLOG_PROSE } from "@kuyash/site-kit/blog/BlogContent";
import { Button } from "@kuyash/ui/Button";
import { cx } from "@kuyash/ui/cx";
import { FileInput } from "@kuyash/ui/FileInput";
import { IconButton } from "@kuyash/ui/IconButton";
import { uploadBlogImage } from "@kuyash/api/admin";
import { ApiError } from "@kuyash/api/client";
import { fromTiptap, isSafeHref, toTiptap, type BlogDoc, type ImageInfo } from "@kuyash/api/blog-content";
import { EDITOR_EXTENSIONS } from "@kuyash/site-kit/lib/blog-editor-schema";
import { PHOTO_ACCEPT, photoProblem } from "@kuyash/api/photo-upload";

interface Props {
  /** The label's id, so the writing area is named by the form's "Content" label. */
  labelledBy: string;
  initial: BlogDoc;
  images: Record<string, ImageInfo>;
  onChange: (content: BlogDoc) => void;
}

const MOD = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl+";

function ToolButton({
  icon,
  label,
  shortcut,
  pressed,
  disabled,
  onClick,
  controls,
}: {
  icon: LucideIcon;
  label: string;
  shortcut?: string;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
  controls?: string;
}) {
  return (
    <IconButton
      icon={icon}
      label={label}
      aria-pressed={pressed}
      aria-keyshortcuts={shortcut ? shortcut.replace("⌘", "Meta+") : undefined}
      aria-controls={controls}
      title={shortcut ? `${label} (${shortcut})` : label}
      disabled={disabled}
      // Keep the selection in the text: a mouse-down on a button would move focus.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={cx(pressed && "bg-brand-bg text-ink")}
    />
  );
}

function Panel({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <div id={id} role="group" aria-label={title} className="space-y-3 border-b border-border bg-canvas p-3">
      {children}
    </div>
  );
}

function normaliseHref(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) || trimmed.startsWith("/")) return trimmed;
  // "example.org/page" means the outside site, as anyone typing it intends.
  return /^[^\s/]+\.[^\s/]+/.test(trimmed) ? `https://${trimmed}` : trimmed;
}

export function BlogEditor({ labelledBy, initial, images, onChange }: Props) {
  const ids = useId();
  const linkPanelId = `${ids}-link`;
  const imagePanelId = `${ids}-image`;

  const [panel, setPanel] = useState<"" | "link" | "image">("");
  const [href, setHref] = useState("");
  const [linkError, setLinkError] = useState("");

  const [file, setFile] = useState<File | undefined>();
  const [alt, setAlt] = useState("");
  const [caption, setCaption] = useState("");
  const [imageError, setImageError] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // The key handler is created once, before the editor exists: it reaches
  // the current editor and the current `openLink` through these refs.
  const editorRef = useRef<Editor | null>(null);
  const openLinkRef = useRef<(editor: Editor) => void>(() => {});

  const editor = useEditor({
    extensions: EDITOR_EXTENSIONS,
    content: toTiptap(initial, images),
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": labelledBy,
        "data-testid": "blog-editor",
        class: cx(
          BLOG_PROSE,
          "min-h-72 px-4 py-4 focus:outline-none [&_img]:h-auto [&_img]:w-full [&_img]:rounded-card",
          "[&_.ProseMirror-selectednode]:outline-2 [&_.ProseMirror-selectednode]:outline-action",
        ),
      },
      handleKeyDown: (_view, event) => {
        const current = editorRef.current;
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k" && current) {
          event.preventDefault();
          openLinkRef.current(current);
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: current }) => onChange(fromTiptap(current.getJSON())),
  });

  editorRef.current = editor;

  function openLink(current: Editor) {
    setHref(String(current.getAttributes("link").href ?? ""));
    setLinkError("");
    setPanel("link");
  }
  openLinkRef.current = openLink;

  function applyLink() {
    if (!editor) return;
    const value = normaliseHref(href);

    if (!value) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      setPanel("");
      return;
    }
    if (!isSafeHref(value)) {
      setLinkError("Use an address starting with https://, mailto:, tel: or / for a page on this site.");
      return;
    }

    const chain = editor.chain().focus().extendMarkRange("link");
    if (editor.state.selection.empty && !editor.isActive("link")) {
      // Nothing selected: the address itself becomes the linked words.
      chain.insertContent({ type: "text", text: value, marks: [{ type: "link", attrs: { href: value } }] }).run();
    } else {
      chain.setLink({ href: value }).run();
    }
    setPanel("");
  }

  function chooseImage(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    if (!chosen) return;

    const problem = photoProblem(chosen);
    setFile(problem ? undefined : chosen);
    setImageError(problem);
    setAlt("");
    setCaption("");
    setPanel("image");
  }

  async function insertImage() {
    if (!editor || !file) return;
    if (!alt.trim()) {
      setImageError("Describe the picture for people who cannot see it.");
      return;
    }

    setUploading(true);
    setImageError("");
    try {
      const uploaded = await uploadBlogImage(file);
      editor
        .chain()
        .focus()
        .insertContent({
          type: "blogImage",
          attrs: { id: uploaded.id, src: uploaded.url, alt: alt.trim(), caption: caption.trim() },
        })
        .run();
      setPanel("");
      setFile(undefined);
    } catch (caught) {
      setImageError(caught instanceof ApiError ? caught.message : "Could not upload that picture.");
    } finally {
      setUploading(false);
    }
  }

  const active = (name: string, attrs?: Record<string, unknown>) => Boolean(editor?.isActive(name, attrs));
  const run = (action: (editor: Editor) => void) => () => {
    if (editor) action(editor);
  };

  return (
    <div className="overflow-hidden rounded-input border border-control bg-white focus-within:border-action">
      <div
        role="toolbar"
        aria-label="Formatting"
        className="flex flex-wrap items-center gap-0.5 border-b border-border bg-canvas p-1"
      >
        <ToolButton
          icon={Heading2}
          label="Heading"
          pressed={active("heading", { level: 2 })}
          onClick={run((e) => e.chain().focus().toggleHeading({ level: 2 }).run())}
        />
        <ToolButton
          icon={Heading3}
          label="Subheading"
          pressed={active("heading", { level: 3 })}
          onClick={run((e) => e.chain().focus().toggleHeading({ level: 3 }).run())}
        />
        <span className="mx-1 h-6 w-px bg-border" aria-hidden />
        <ToolButton
          icon={Bold}
          label="Bold"
          shortcut={`${MOD}B`}
          pressed={active("bold")}
          onClick={run((e) => e.chain().focus().toggleBold().run())}
        />
        <ToolButton
          icon={Italic}
          label="Italic"
          shortcut={`${MOD}I`}
          pressed={active("italic")}
          onClick={run((e) => e.chain().focus().toggleItalic().run())}
        />
        <ToolButton
          icon={LinkIcon}
          label="Link"
          shortcut={`${MOD}K`}
          pressed={active("link")}
          controls={panel === "link" ? linkPanelId : undefined}
          onClick={run(openLink)}
        />
        <span className="mx-1 h-6 w-px bg-border" aria-hidden />
        <ToolButton
          icon={List}
          label="Bulleted list"
          pressed={active("bulletList")}
          onClick={run((e) => e.chain().focus().toggleBulletList().run())}
        />
        <ToolButton
          icon={ListOrdered}
          label="Numbered list"
          pressed={active("orderedList")}
          onClick={run((e) => e.chain().focus().toggleOrderedList().run())}
        />
        <ToolButton
          icon={Quote}
          label="Quote"
          pressed={active("blockquote")}
          onClick={run((e) => e.chain().focus().toggleBlockquote().run())}
        />
        <ToolButton
          icon={ImagePlus}
          label="Picture"
          controls={panel === "image" ? imagePanelId : undefined}
          onClick={() => fileInput.current?.click()}
        />
        <ToolButton
          icon={Minus}
          label="Divider"
          onClick={run((e) => e.chain().focus().setHorizontalRule().run())}
        />
        <span className="mx-1 h-6 w-px bg-border" aria-hidden />
        <ToolButton
          icon={Undo2}
          label="Undo"
          shortcut={`${MOD}Z`}
          disabled={!editor?.can().undo()}
          onClick={run((e) => e.chain().focus().undo().run())}
        />
        <ToolButton
          icon={Redo2}
          label="Redo"
          shortcut={`${MOD}Shift+Z`}
          disabled={!editor?.can().redo()}
          onClick={run((e) => e.chain().focus().redo().run())}
        />
        {/* Opened by the Picture button; its own button stays out of sight. */}
        <FileInput
          ref={fileInput}
          id={`${ids}-file`}
          buttonLabel="Choose a picture for the post"
          accept={PHOTO_ACCEPT}
          showName={false}
          className="hidden"
          onChange={chooseImage}
        />
      </div>

      {panel === "link" && (
        <Panel id={linkPanelId} title="Link">
          <label htmlFor={`${ids}-href`} className="block text-small font-medium text-ink">
            Link address
          </label>
          <input
            id={`${ids}-href`}
            autoFocus
            value={href}
            onChange={(event) => {
              setHref(event.target.value);
              setLinkError("");
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                applyLink();
              }
              if (event.key === "Escape") setPanel("");
            }}
            placeholder="https://… or /academy"
            aria-invalid={Boolean(linkError)}
            aria-describedby={linkError ? `${ids}-href-error` : undefined}
            className="min-h-11 w-full rounded-input border border-control bg-white px-3 text-base text-ink"
          />
          {linkError && (
            <p id={`${ids}-href-error`} className="text-small text-error">
              {linkError}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={applyLink}>
              {href.trim() ? "Apply link" : "Remove link"}
            </Button>
            <Button variant="quiet" size="sm" onClick={() => setPanel("")}>
              Cancel
            </Button>
          </div>
        </Panel>
      )}

      {panel === "image" && (
        <Panel id={imagePanelId} title="Picture">
          {file && (
            <>
              <p className="text-small text-body">
                {file.name}. It is uploaded when you insert it.
              </p>
              <label htmlFor={`${ids}-alt`} className="block text-small font-medium text-ink">
                Describe the picture <span className="text-body">(required)</span>
              </label>
              <input
                id={`${ids}-alt`}
                autoFocus
                value={alt}
                maxLength={200}
                onChange={(event) => {
                  setAlt(event.target.value);
                  setImageError("");
                }}
                placeholder="e.g. Rows of young maize at Uke Karu"
                aria-describedby={`${ids}-alt-hint`}
                className="min-h-11 w-full rounded-input border border-control bg-white px-3 text-base text-ink"
              />
              <p id={`${ids}-alt-hint`} className="text-caption text-body">
                Read aloud to people who cannot see it.
              </p>
              <label htmlFor={`${ids}-caption`} className="block text-small font-medium text-ink">
                Caption <span className="text-body">(optional)</span>
              </label>
              <input
                id={`${ids}-caption`}
                value={caption}
                maxLength={300}
                onChange={(event) => setCaption(event.target.value)}
                className="min-h-11 w-full rounded-input border border-control bg-white px-3 text-base text-ink"
              />
            </>
          )}
          {imageError && (
            <p role="alert" className="text-small text-error">
              {imageError}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {file && (
              <Button size="sm" loading={uploading} onClick={() => void insertImage()}>
                Insert picture
              </Button>
            )}
            <Button variant="quiet" size="sm" disabled={uploading} onClick={() => setPanel("")}>
              Cancel
            </Button>
          </div>
        </Panel>
      )}

      <EditorContent editor={editor} />
    </div>
  );
}
