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
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";

import { ApiError } from "@/lib/api/client";
import {
  createCategory,
  deleteCategory,
  listStaffCategories,
  updateCategory,
  type StaffCategory,
} from "@/lib/api/admin";
import { DataScreen } from "@/components/admin/DataScreen";
import { FormField } from "@/components/ui/FormField";
import { FormTextarea } from "@/components/ui/FormTextarea";

/** The same types and limit as product photographs; the server checks again. */
const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MAX_BYTES = 10 * 1024 * 1024;

function problemWith(file: File): string {
  if (!ACCEPTED.includes(file.type)) return "Use a JPEG, PNG, WebP or AVIF photograph.";
  if (file.size > MAX_BYTES) return "That photograph is over 10 MB. Use a smaller one.";
  return "";
}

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
      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <p className="mb-4 text-sm text-gray-600">
          A category with products in it cannot be deleted. Move them first, or hide it.
        </p>

        <ul className="mb-6 divide-y divide-gray-100">
          {categories.map((category) => (
            <li key={category.id} className="py-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-3">
                  <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-gray-100">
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
                    <strong>{category.name}</strong>{" "}
                    <span className="text-gray-500">
                      {category.product_count} product{category.product_count === 1 ? "" : "s"}
                      {" · position "}
                      {category.sort_order}
                      {!category.is_active && " · hidden"}
                    </span>
                    {category.description && (
                      <span className="block truncate text-gray-500">{category.description}</span>
                    )}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Edit ${category.name}`}
                    aria-expanded={editing === category.slug}
                    onClick={() =>
                      setEditing((current) => (current === category.slug ? null : category.slug))
                    }
                    className="rounded-lg p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () => updateCategory(category.slug, { is_active: !category.is_active }),
                        category.is_active
                          ? `${category.name} is hidden from the shop.`
                          : `${category.name} is back in the shop.`,
                      )
                    }
                    className="rounded-lg px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-50"
                  >
                    {category.is_active ? "Hide" : "Show"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Delete ${category.name}`}
                    onClick={() =>
                      void run(() => deleteCategory(category.slug), `${category.name} removed.`)
                    }
                    className="text-gray-500 hover:text-red-600 disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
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
            placeholder="e.g. Herbs & spices"
          />
          <button
            type="button"
            disabled={busy || newCategory.trim().length < 2}
            onClick={() =>
              void run(async () => {
                await createCategory({ name: newCategory.trim() });
                setNewCategory("");
              }, "Category added.")
            }
            className="flex items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-secondary disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> Add
          </button>
        </div>
      </section>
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
      const problem = problemWith(image);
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
      className="mt-3 space-y-4 rounded-xl border border-gray-200 bg-gray-50 p-4"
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
            className="mb-2 block text-sm font-medium text-gray-700"
          >
            Photograph {category.image ? "(replaces the current one)" : ""}
          </label>
          <input
            id={`${prefix}-image`}
            type="file"
            accept={ACCEPTED.join(",")}
            onChange={(e) => setImage(e.target.files?.[0])}
            className="block text-sm text-gray-700 file:mr-3 file:rounded-full file:border-0 file:bg-white file:px-4 file:py-2 file:text-sm file:font-medium file:text-gray-800 file:shadow-sm"
          />
          <p className="mt-1 text-xs text-gray-500">JPEG, PNG, WebP or AVIF, up to 10 MB.</p>
        </div>
      </div>
      <button
        type="submit"
        disabled={busy}
        className="flex items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-secondary disabled:opacity-50"
      >
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Save
      </button>
    </form>
  );
}
