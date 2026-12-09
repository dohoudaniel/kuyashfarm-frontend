"use client";

/**
 * Shop categories: name, words, photograph, position (Phase 6, CMS-2).
 *
 * The public category pages show a description and a photograph, and list
 * categories in the order set here. Until this screen, the only place that
 * reached categories was Settings, which is administrator-only, and it could
 * set nothing but a name. Staff edit content, so staff can open this one; the
 * API has always allowed them (`IsStaff`).
 *
 * The slug never changes after creation: it is the shop URL, and links to it
 * are already out in the world.
 */

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { Pencil, Plus, Trash2 } from "lucide-react";

import { ApiError } from "@/lib/api/client";
import {
  createCategory,
  deleteCategory,
  listStaffCategories,
  updateCategory,
  type StaffCategory,
} from "@/lib/api/admin";
import { DataScreen } from "@/components/admin/DataScreen";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FormField } from "@/components/ui/FormField";
import { StatusPill } from "@/components/ui/StatusPill";
import { FormTextarea } from "@/components/ui/FormTextarea";
import { PHOTO_ACCEPT, photoProblem } from "@/lib/photo-upload";

const ICON_BUTTON =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-input text-body hover:bg-canvas hover:text-ink disabled:opacity-50";

function describe(caught: unknown, fallback: string): string {
  return caught instanceof ApiError ? caught.message : fallback;
}

export default function CategoriesClient() {
  const [categories, setCategories] = useState<StaffCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [newCategory, setNewCategory] = useState("");
  /** The category the delete dialog is asking about. */
  const [deleting, setDeleting] = useState<StaffCategory | null>(null);

  const load = useCallback(async () => {
    try {
      setCategories(await listStaffCategories());
      setError("");
    } catch (caught) {
      setError(describe(caught, "Could not load the categories."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function run(action: () => Promise<unknown>, success: string): Promise<boolean> {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await action();
      setMessage(success);
      void load();
      return true;
    } catch (caught) {
      // The server's refusals are specific ("products are still in this
      // category", "upload a valid image"), so they are shown as sent.
      setError(describe(caught, "That did not work."));
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <DataScreen
      title="Categories"
      description="The shop's sections. The description and photograph appear on the category pages, in the order set here."
      loading={loading}
      error={error}
      message={message}
    >
      <section className="rounded-card bg-white p-5 shadow-card">
        <p className="mb-4 text-small text-body">
          A category with products in it cannot be deleted. Move them first, or hide it.
        </p>

        <ul className="mb-6 divide-y divide-border">
          {categories.map((category) => (
            <li key={category.id} className="py-2 text-small text-ink">
              <div className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-3">
                  <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-input bg-canvas">
                    {category.image && (
                      <Image
                        src={category.image}
                        alt=""
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    )}
                  </span>
                  <span className="min-w-0">
                    <strong className="font-semibold">{category.name}</strong>{" "}
                    <span className="text-body">
                      {category.product_count} product{category.product_count === 1 ? "" : "s"}
                      {" · position "}
                      {category.sort_order}
                    </span>
                    {!category.is_active && (
                      <>
                        {" "}
                        <StatusPill kind="published" status="DRAFT" label="Hidden" />
                      </>
                    )}
                    {category.description && (
                      <span className="block truncate text-body">{category.description}</span>
                    )}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Edit ${category.name}`}
                    aria-expanded={editing === category.slug}
                    onClick={() =>
                      setEditing((current) => (current === category.slug ? null : category.slug))
                    }
                    className={ICON_BUTTON}
                  >
                    <Pencil aria-hidden className="h-4 w-4" />
                  </button>
                  <Button
                    variant="quiet"
                    size="sm"
                    disabled={busy}
                    className="px-3"
                    onClick={() =>
                      void run(
                        () => updateCategory(category.slug, { is_active: !category.is_active }),
                        category.is_active
                          ? `${category.name} is hidden from the shop.`
                          : `${category.name} is back in the shop.`,
                      )
                    }
                  >
                    {category.is_active ? "Hide" : "Show"}
                  </Button>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Delete ${category.name}`}
                    onClick={() => setDeleting(category)}
                    className={`${ICON_BUTTON} hover:text-tone-danger`}
                  >
                    <Trash2 aria-hidden className="h-4 w-4" />
                  </button>
                </span>
              </div>

              {editing === category.slug && (
                <CategoryEditor
                  category={category}
                  busy={busy}
                  onInvalid={(problem) => {
                    setMessage("");
                    setError(problem);
                  }}
                  onSave={async (input, image) => {
                    const saved = await run(
                      () => updateCategory(category.slug, input, image),
                      `${category.name} saved.`,
                    );
                    if (saved) setEditing(null);
                  }}
                />
              )}
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-end gap-3">
          <FormField
            label="New category"
            name="category_name"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder="e.g. Herbs and spices"
          />
          <Button
            size="sm"
            disabled={busy || newCategory.trim().length < 2}
            onClick={() =>
              void run(async () => {
                await createCategory({ name: newCategory.trim() });
                setNewCategory("");
              }, "Category added.")
            }
          >
            <Plus aria-hidden className="h-4 w-4" /> Add
          </Button>
        </div>
      </section>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this category?"
        description={
          deleting &&
          `Delete ${deleting.name}? A category that still has products cannot be deleted; move them first, or hide it instead.`
        }
        confirmLabel="Delete category"
        destructive
        busy={busy}
        onConfirm={() => {
          const target = deleting;
          if (!target) return;
          void run(() => deleteCategory(target.slug), `${target.name} removed.`).finally(() => setDeleting(null));
        }}
        onCancel={() => setDeleting(null)}
      />
    </DataScreen>
  );
}

function CategoryEditor({
  category,
  busy,
  onInvalid,
  onSave,
}: {
  category: StaffCategory;
  busy: boolean;
  onInvalid: (problem: string) => void;
  onSave: (input: { description: string; sort_order: number }, image?: File) => Promise<void>;
}) {
  const [description, setDescription] = useState(category.description);
  const [position, setPosition] = useState(String(category.sort_order));
  const [image, setImage] = useState<File | undefined>(undefined);
  const prefix = `category-${category.slug}`;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const sortOrder = Number(position);
    if (!Number.isInteger(sortOrder) || sortOrder < 0) {
      onInvalid("Position must be a whole number, 0 or more.");
      return;
    }
    if (image) {
      const problem = photoProblem(image);
      if (problem) {
        onInvalid(problem);
        return;
      }
    }
    void onSave({ description: description.trim(), sort_order: sortOrder }, image);
  }

  return (
    <form
      aria-label={`Edit ${category.name}`}
      onSubmit={submit}
      className="mt-3 space-y-4 rounded-input border border-border bg-canvas p-4"
    >
      <FormTextarea
        label="Description"
        name={`${prefix}-description`}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        rows={3}
        placeholder="One or two sentences shown on the category page."
      />
      <div className="flex flex-wrap items-end gap-4">
        <FormField
          label="Position (lower shows first)"
          name={`${prefix}-position`}
          type="number"
          value={position}
          onChange={(e) => setPosition(e.target.value)}
        />
        <div>
          <label
            htmlFor={`${prefix}-image`}
            className="mb-2 block text-small font-medium text-ink"
          >
            Photograph {category.image ? "(replaces the current one)" : ""}
          </label>
          <input
            id={`${prefix}-image`}
            type="file"
            accept={PHOTO_ACCEPT}
            onChange={(e) => setImage(e.target.files?.[0])}
            className="block min-h-11 text-small text-body file:mr-3 file:min-h-11 file:rounded-input file:border file:border-control file:bg-white file:px-4 file:text-small file:font-medium file:text-ink"
          />
          <p className="mt-1 text-caption text-body">JPEG, PNG, WebP or AVIF, up to 10 MB.</p>
        </div>
      </div>
      <Button type="submit" size="sm" loading={busy}>
        Save
      </Button>
    </form>
  );
}
