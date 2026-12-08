"use client";

/**
 * Product photography.
 *
 * The catalogue holds eighteen real products and, until this screen existed,
 * zero photographs — `seed_catalogue` creates none deliberately, because the
 * pictures have to come from the farm. Every product page said "No photograph
 * yet". This is how they get there without a developer.
 *
 * Three things the UI has to make obvious, because each is a rule enforced
 * server-side that is invisible otherwise:
 *
 *  * the **primary** image is the one on the card and in search results;
 *  * the first upload becomes primary automatically, so one photograph is
 *    enough to fix an empty card;
 *  * deleting the primary promotes the next, so a product cannot end up with
 *    a full gallery and a blank card.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Loader2, Star, Trash2, Upload } from "lucide-react";

import { ApiError } from "@/lib/api/client";
import { useAuth } from "@/lib/context/AuthContext";
import {
  deleteProduct,
  deleteProductImage,
  listProductImages,
  listStaffCategories,
  listStaffProducts,
  setPrimaryImage,
  uploadProductImage,
  type ProductImage,
  type StaffCategory,
  type StaffProduct,
} from "@/lib/api/admin";
import { DataScreen } from "@/components/admin/DataScreen";
import { Button, buttonClasses } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field, Input } from "@/components/ui/Field";
import { ProductForm } from "./ProductForm";
import { BulkTiers } from "./BulkTiers";
import { cn } from "@/lib/utils";

/** Mirrors the server's allow-list, so an obvious refusal happens before the upload. */
const ACCEPTED = "image/jpeg,image/png,image/webp,image/avif";
const MAX_BYTES = 10 * 1024 * 1024;

export default function ProductImagesClient() {
  const [products, setProducts] = useState<StaffProduct[]>([]);
  const [categories, setCategories] = useState<StaffCategory[]>([]);
  const [selected, setSelected] = useState<StaffProduct | null>(null);
  /** "new" while creating, the product while editing, null otherwise. */
  const [editing, setEditing] = useState<StaffProduct | "new" | null>(null);
  const [images, setImages] = useState<ProductImage[]>([]);
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  // What the delete dialog is asking about: one photograph, or the product.
  const [deleting, setDeleting] = useState<{ image: ProductImage } | "product" | null>(null);

  const fileInput = useRef<HTMLInputElement>(null);
  // A new product needs a price, and prices are an administrator's (AZ-1).
  const { user } = useAuth();
  const canCreate = user?.role === "ADMIN";

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      // The staff listing, not the public one: it includes retired products,
      // which is exactly who somebody is looking for when they search.
      const page = await listStaffProducts({ search: search.trim() || undefined });
      setProducts(page.results);
      setError("");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load products.");
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    // Debounced: this fires on every keystroke in the search box otherwise,
    // and the endpoint is paginated and not free.
    const timer = setTimeout(() => void loadProducts(), 300);
    return () => clearTimeout(timer);
  }, [loadProducts]);

  useEffect(() => {
    // Needed before a product can be created — a product must have one.
    listStaffCategories().then(setCategories).catch(() => undefined);
  }, []);

  const openProduct = useCallback(async (product: StaffProduct) => {
    setSelected(product);
    setEditing(null);
    setMessage("");
    setError("");
    try {
      setImages(await listProductImages(product.slug));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load the photographs.");
    }
  }, []);

  async function onFiles(files: FileList | null) {
    if (!files?.length || !selected) return;

    setBusy(true);
    setError("");
    setMessage("");

    // Sequential, not `Promise.all`. Each upload decides whether it is the
    // first — and therefore primary — by reading what already exists, so
    // firing them together makes "which one is primary" a race.
    let uploaded = 0;
    try {
      for (const file of Array.from(files)) {
        if (file.size > MAX_BYTES) {
          throw new ApiError(`${file.name} is larger than 10 MB.`, 400);
        }
        await uploadProductImage(selected.slug, file, { altText: selected.name });
        uploaded += 1;
      }
      setMessage(`${uploaded} photograph${uploaded === 1 ? "" : "s"} uploaded.`);
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : "That upload failed. Please try again.",
      );
    } finally {
      // Refresh regardless: a partial failure still uploaded the earlier files,
      // and leaving them off the screen makes it look as though nothing worked.
      setImages(await listProductImages(selected.slug).catch(() => images));
      // Let the same file be chosen again after a failure.
      if (fileInput.current) fileInput.current.value = "";
      setBusy(false);
      void loadProducts();
    }
  }

  async function onSetPrimary(image: ProductImage) {
    if (!selected || image.is_primary) return;
    setBusy(true);
    try {
      await setPrimaryImage(selected.slug, image.id);
      setImages(await listProductImages(selected.slug));
      setMessage("Card photograph updated.");
      void loadProducts();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not update that.");
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(image: ProductImage) {
    if (!selected) return;

    setBusy(true);
    try {
      await deleteProductImage(selected.slug, image.id);
      setImages(await listProductImages(selected.slug));
      setMessage("Photograph deleted.");
      void loadProducts();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not delete that.");
    } finally {
      setBusy(false);
    }
  }

  async function onDeleteProduct(product: StaffProduct) {
    try {
      await deleteProduct(product.slug);
      setSelected(null);
      setMessage("Product deleted.");
      void loadProducts();
    } catch (caught) {
      // The server refuses once it has been ordered, and names
      // the alternative. Show that rather than a generic error.
      setError(caught instanceof ApiError ? caught.message : "Could not delete that.");
    }
  }

  return (
    <DataScreen
      title="Products"
      description="Add and edit what you sell. The first photograph you upload becomes the product card image."
      loading={false}
      error={error}
      message={message}
      toolbar={
        canCreate && (
          <Button
            size="sm"
            onClick={() => {
              setEditing("new");
              setSelected(null);
            }}
          >
            New product
          </Button>
        )
      }
    >
      <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
        <section className="rounded-card bg-white p-4 shadow-card">
          <Field label="Find a product" id="product-search" className="mb-3">
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search: Tomatoes or DRY-013"
            />
          </Field>

          {loading ? (
            <p role="status" className="py-6 text-center text-small text-body">
              <Loader2 aria-hidden className="mx-auto h-5 w-5 animate-spin" />
              <span className="sr-only">Loading</span>
            </p>
          ) : products.length === 0 ? (
            <p className="py-6 text-center text-small text-body">No products match that.</p>
          ) : (
            <ul className="max-h-[28rem] space-y-1 overflow-y-auto">
              {products.map((product) => (
                <li key={product.id}>
                  <button
                    type="button"
                    aria-current={selected?.id === product.id || undefined}
                    onClick={() => void openProduct(product)}
                    className={cn(
                      "flex min-h-11 w-full items-center justify-between gap-2 rounded-input px-3 py-2 text-left text-small",
                      selected?.id === product.id
                        ? "bg-action font-medium text-white"
                        : "text-ink hover:bg-canvas",
                    )}
                  >
                    <span className="truncate">{product.name}</span>
                    {/* The reason someone opened this screen: which products
                        are still showing an empty card. */}
                    {!product.has_image && (
                      <span
                        className={cn(
                          "shrink-0 rounded-pill px-2 py-0.5 text-caption",
                          selected?.id === product.id
                            ? "bg-white/20"
                            : "bg-tone-warning-bg text-tone-warning",
                        )}
                      >
                        no photo
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-card bg-white p-5 shadow-card">
          {editing ? (
            <ProductForm
              /* Remounts when the target changes, so nothing carries over
                 between one product and the next — including photographs
                 staged for a product that was never created. See the note on
                 `ProductForm` itself. */
              key={editing === "new" ? "new" : editing.slug}
              product={editing === "new" ? undefined : editing}
              categories={categories}
              onCancel={() => setEditing(null)}
              onSaved={(saved, note) => {
                setEditing(null);
                // The form's own note when it has one — it is the only thing
                // that knows how many photographs went up, and whether they
                // all did. `openProduct` clears the banner, so this is set
                // after it rather than before.
                void loadProducts();
                void openProduct(saved).then(() =>
                  setMessage(note ?? `${saved.name} saved.`),
                );
              }}
            />
          ) : !selected ? (
            <p className="py-16 text-center text-small text-body">
              Choose a product to edit it, or add a new one.
            </p>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lead font-semibold text-ink">{selected.name}</h2>
                  <p className="text-caption text-body">
                    SKU <span className="font-code">{selected.sku}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setEditing(selected)}>
                    Edit details
                  </Button>
                  <Button
                    variant="quiet"
                    size="sm"
                    onClick={() => setDeleting("product")}
                    className="text-tone-danger"
                  >
                    Delete
                  </Button>
                  <label
                    className={buttonClasses({
                      size: "sm",
                      className: cn("cursor-pointer focus-within:ring-2 focus-within:ring-action focus-within:ring-offset-2", busy && "cursor-not-allowed opacity-60"),
                    })}
                  >
                    {busy ? (
                      <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload aria-hidden className="h-4 w-4" />
                    )}
                    {busy ? "Uploading…" : "Upload photographs"}
                    <input
                      ref={fileInput}
                      type="file"
                      accept={ACCEPTED}
                      multiple
                      disabled={busy}
                      onChange={(event) => void onFiles(event.target.files)}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              {images.length === 0 ? (
                <EmptyState
                  title="No photographs yet."
                  description="The first one you upload becomes the product card image."
                />
              ) : (
                <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  {images.map((image) => (
                    <li
                      key={image.id}
                      className={cn(
                        "overflow-hidden rounded-card border",
                        image.is_primary ? "border-action ring-1 ring-action" : "border-border",
                      )}
                    >
                      <div className="relative aspect-square bg-canvas">
                        <Image
                          src={image.image}
                          alt={image.alt_text || selected.name}
                          fill
                          sizes="(max-width: 640px) 50vw, 200px"
                          className="object-cover"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-1 px-2">
                        {image.is_primary ? (
                          <span className="flex min-h-11 items-center gap-1 text-caption font-semibold text-action">
                            <Star aria-hidden className="h-4 w-4 fill-current" /> On the card
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void onSetPrimary(image)}
                            className="flex min-h-11 items-center gap-1 text-caption font-medium text-body hover:text-ink disabled:opacity-50"
                          >
                            <Star aria-hidden className="h-4 w-4" /> Use on card
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setDeleting({ image })}
                          aria-label="Delete photograph"
                          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-input text-body hover:bg-canvas hover:text-tone-danger disabled:opacity-50"
                        >
                          <Trash2 aria-hidden className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {/* Keyed on the slug so switching products builds a fresh panel
                  rather than showing the previous product's tiers until its
                  own request lands. */}
              <BulkTiers key={selected.slug} slug={selected.slug} unit={selected.unit} />
            </>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={deleting !== null}
        title={deleting === "product" ? "Delete product" : "Delete photograph"}
        description={
          deleting === "product" ? `Delete ${selected?.name ?? "this product"}?` : "Delete this photograph?"
        }
        confirmLabel={deleting === "product" ? "Delete product" : "Delete photograph"}
        destructive
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          const target = deleting;
          setDeleting(null);
          if (target === "product") {
            if (selected) void onDeleteProduct(selected);
          } else if (target) {
            void onDelete(target.image);
          }
        }}
      />
    </DataScreen>
  );
}
