"use client";

/**
 * Products and photos (spec 23 SA-7 mockup, built in SA-8d).
 *
 * A list beside an editor. The list's tabs are the API's own filters, each
 * with its count (SA-8a.8). The editor holds the photos, then the fields and a
 * save bar (`ProductForm`), then bulk tiers. On a phone the list and the
 * editor take turns.
 *
 * Three photo rules the screen has to make obvious, because each is enforced
 * server-side and invisible otherwise:
 *
 *  * the **main** photo is the one on the card and in search results;
 *  * the first upload becomes main automatically, so one photo is enough to
 *    fix an empty card;
 *  * deleting the main photo promotes the next, so a product cannot end up
 *    with a full gallery and a blank card.
 */

import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ExternalLink, ImageIcon, ImagePlus, Loader2, Plus, RefreshCw, Search, Star, Trash2 } from "lucide-react";

import { ApiError } from "@kuyash/api/client";
import { useAuth } from "@kuyash/auth/AuthContext";
import { holds } from "@kuyash/auth/abilities";
import {
  deleteProduct,
  deleteProductImage,
  getProductCounts,
  listProductImages,
  listStaffCategories,
  listStaffProducts,
  setPrimaryImage,
  uploadProductImage,
  type ProductCounts,
  type ProductImage,
  type StaffCategory,
  type StaffProduct,
} from "@kuyash/api/admin";
import { Button } from "@kuyash/ui/Button";
import { ConfirmDialog } from "@kuyash/ui/ConfirmDialog";
import { Input } from "@kuyash/ui/Field";
import { FileInput } from "@kuyash/ui/FileInput";
import { cn } from "@kuyash/ui/utils";

import { dayPhrase } from "../overview/farmDay";
import { priceEach } from "../parts/money";
import { TonePill } from "../parts/TonePill";
import { useBackofficeRouting } from "../routing";
import { BulkTiers } from "./BulkTiers";
import { ProductForm } from "./ProductForm";
import { ACCEPTED_TYPES, MAX_BYTES } from "./PhotoPicker";

const ACCEPTED = ACCEPTED_TYPES.join(",");

type TabKey = "all" | "low" | "photo" | "hidden";

const TABS: { key: TabKey; label: string; count: keyof ProductCounts }[] = [
  { key: "all", label: "All", count: "total" },
  { key: "low", label: "Running low", count: "low_stock" },
  { key: "photo", label: "No photo", count: "missing_image" },
  { key: "hidden", label: "Hidden", count: "hidden" },
];

function filterOf(tab: TabKey) {
  if (tab === "low") return { low_stock: true };
  if (tab === "photo") return { missing_image: true };
  if (tab === "hidden") return { is_active: false };
  return {};
}

/** What the list says about stock: the figure that matters, in the tone it needs. */
function StockNote({ product }: { product: StaffProduct }) {
  if (product.stock_status === "OUT_OF_STOCK") return <TonePill tone="neutral">Sold out</TonePill>;
  if (product.stock_status === "LOW_STOCK") {
    return <TonePill tone="warning">{product.quantity_available} left</TonePill>;
  }
  return <span className="text-small tabular-nums text-body">{product.quantity_available} in stock</span>;
}

function Thumb({ src }: { src: string | null }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- a signed URL from the API, not a static asset
    <img src={src} alt="" className="h-12 w-12 shrink-0 rounded-input bg-wash object-cover" />
  ) : (
    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-input border border-dashed border-edge bg-wash text-body">
      <ImageIcon aria-hidden className="h-5 w-5" />
    </span>
  );
}

export default function ProductImagesClient() {
  const { site } = useBackofficeRouting();
  // A new product needs a price, and prices are an administrator's (AZ-1).
  const { user } = useAuth();
  const canCreate = holds(user, "catalog.set_price");

  const [products, setProducts] = useState<StaffProduct[]>([]);
  const [more, setMore] = useState(false);
  const [page, setPage] = useState(1);
  const [counts, setCounts] = useState<ProductCounts | null>(null);
  const [categories, setCategories] = useState<StaffCategory[]>([]);
  const [tab, setTab] = useState<TabKey>("all");
  // The top bar's search links here with `?search=` (SA-8b).
  const initialSearch = useSearchParams()?.get("search") ?? "";
  const [search, setSearch] = useState(initialSearch);

  /** The product open in the editor, "new" while creating one. */
  const [open, setOpen] = useState<StaffProduct | "new" | null>(null);
  const [images, setImages] = useState<ProductImage[]>([]);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  // What the delete dialog is asking about: one photo, or the product.
  const [deleting, setDeleting] = useState<{ image: ProductImage; index: number } | "product" | null>(null);
  /** A replacement chosen for the main photo, waiting for "Replace photo" (it removes the old one). */
  const [replacing, setReplacing] = useState<{ old: ProductImage; file: File } | null>(null);
  const [dragging, setDragging] = useState(false);
  const editorRef = useRef<HTMLElement>(null);

  const selected = open !== null && open !== "new" ? open : null;

  const load = useCallback(
    /** `keepError`: a refresh after a failed action must not wipe its message. */
    async (nextPage = 1, keepError = false) => {
      setLoading(true);
      try {
        // The staff listing, not the public one: it includes hidden products,
        // which is exactly who somebody is looking for when they search.
        const result = await listStaffProducts({ search: search.trim() || undefined, page: nextPage, ...filterOf(tab) });
        setProducts((shown) => (nextPage === 1 ? result.results : [...shown, ...result.results]));
        setMore(result.next !== null);
        setPage(nextPage);
        if (!keepError) setError("");
      } catch (caught) {
        setError(caught instanceof ApiError ? caught.message : "Could not load products.");
      } finally {
        setLoading(false);
      }
      // The counts follow the search, not the tab.
      getProductCounts(search.trim()).then(setCounts).catch(() => setCounts(null));
    },
    [search, tab],
  );

  useEffect(() => {
    // Debounced: this fires on every keystroke in the search box otherwise,
    // and the endpoint is paginated and not free.
    const timer = setTimeout(() => void load(1), 300);
    return () => clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    // Needed before a product can be created: a product must have one.
    listStaffCategories().then(setCategories).catch(() => undefined);
  }, []);

  const openProduct = useCallback(async (product: StaffProduct) => {
    setOpen(product);
    setMessage("");
    setError("");
    setImages([]);
    try {
      setImages(await listProductImages(product.slug));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load the photos.");
    }
  }, []);

  /** After any photo change: the gallery, and the list's thumbnail and "No photo". */
  async function refreshPhotos(product: StaffProduct) {
    setImages(await listProductImages(product.slug).catch(() => images));
    void load(1, true);
  }

  function tooBig(files: File[]): string | null {
    const big = files.find((file) => file.size > MAX_BYTES);
    return big ? `${big.name} is larger than 10 MB.` : null;
  }

  async function addPhotos(list: FileList | File[] | null) {
    const files = Array.from(list ?? []);
    if (!files.length || !selected) return;
    const refused = tooBig(files);
    if (refused) {
      setError(refused);
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");
    // Sequential, not `Promise.all`. Each upload decides whether it is the
    // first, and therefore main, by reading what already exists, so firing
    // them together makes "which one is main" a race.
    let uploaded = 0;
    try {
      for (const file of files) {
        await uploadProductImage(selected.slug, file, { altText: selected.name });
        uploaded += 1;
      }
      setMessage(`${uploaded} ${uploaded === 1 ? "photo" : "photos"} added.`);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "That upload failed. Please try again.");
    } finally {
      // Refresh regardless: a partial failure still uploaded the earlier files.
      await refreshPhotos(selected);
      setBusy(false);
    }
  }

  /** The new photo goes up as main first; the old one goes only once it has. */
  function chooseReplacement(old: ProductImage, list: FileList | null) {
    const file = list?.[0];
    if (!file) return;
    const refused = tooBig([file]);
    if (refused) {
      setError(refused);
      return;
    }
    setReplacing({ old, file });
  }

  async function replaceMain(old: ProductImage, file: File) {
    if (!selected) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await uploadProductImage(selected.slug, file, { altText: selected.name, makePrimary: true });
      await deleteProductImage(selected.slug, old.id);
      setMessage("Main photo replaced.");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not replace the photo.");
    } finally {
      await refreshPhotos(selected);
      setBusy(false);
    }
  }

  async function makeMain(image: ProductImage) {
    if (!selected || image.is_primary) return;
    setBusy(true);
    setError("");
    try {
      await setPrimaryImage(selected.slug, image.id);
      setMessage("Main photo changed.");
      await refreshPhotos(selected);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not change the main photo.");
    } finally {
      setBusy(false);
    }
  }

  async function removePhoto(image: ProductImage) {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      await deleteProductImage(selected.slug, image.id);
      setMessage("Photo removed.");
      await refreshPhotos(selected);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not remove that photo.");
    } finally {
      setBusy(false);
    }
  }

  async function removeProduct(product: StaffProduct) {
    setError("");
    try {
      await deleteProduct(product.slug);
      setOpen(null);
      setMessage(`${product.name} deleted.`);
      void load(1);
    } catch (caught) {
      // The server refuses once it has been ordered, and names the
      // alternative. Show that rather than a generic error.
      setError(caught instanceof ApiError ? caught.message : "Could not delete that.");
    }
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    void addPhotos(event.dataTransfer?.files ?? null);
  }

  const onShop = counts ? counts.total - counts.hidden : null;
  const main = images.find((image) => image.is_primary) ?? null;
  const others = images.filter((image) => image !== main);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-h3 font-semibold text-ink">Products and photos</h1>
          {counts && onShop !== null && (
            <p className="mt-2 max-w-[62ch] text-base text-body">
              <b className="font-semibold text-ink">
                {onShop} {onShop === 1 ? "product" : "products"}
              </b>{" "}
              on the shop. {counts.missing_image} {counts.missing_image === 1 ? "has" : "have"} no photo and{" "}
              {counts.low_stock} {counts.low_stock === 1 ? "is" : "are"} running low.
            </p>
          )}
        </div>
        {canCreate && (
          <Button
            size="sm"
            onClick={() => {
              setOpen("new");
              setMessage("");
              setError("");
            }}
          >
            <Plus aria-hidden className="h-4 w-4" /> New product
          </Button>
        )}
      </header>

      {(error || message) && (
        <p
          role={error ? "alert" : "status"}
          className={cn(
            "rounded-input px-4 py-3 text-small",
            error ? "bg-tone-danger-bg text-tone-danger" : "bg-tone-success-bg text-tone-success",
          )}
        >
          {error || message}
        </p>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(20rem,27rem)_minmax(0,1fr)]">
        <section
          aria-label="Find a product"
          className={cn(
            "min-w-0 rounded-card border border-border bg-white shadow-card",
            open !== null && "max-lg:hidden",
          )}
        >
          <div className="p-3 pb-1">
            <Input
              type="search"
              icon={Search}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name or code"
              aria-label="Search products"
              className="text-small"
            />
          </div>
          <nav aria-label="Filter products" className="flex gap-1 overflow-x-auto border-b border-border px-3">
            {TABS.map((entry) => {
              const current = entry.key === tab;
              return (
                <button
                  key={entry.key}
                  type="button"
                  aria-pressed={current}
                  onClick={() => setTab(entry.key)}
                  className={cn(
                    "-mb-px inline-flex min-h-12 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 text-small font-semibold",
                    current ? "border-action text-ink" : "border-transparent text-body hover:text-ink",
                  )}
                >
                  {entry.label}
                  {counts && (
                    <span className="rounded-pill bg-canvas px-2 text-caption tabular-nums text-body">
                      {counts[entry.count]}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {loading && products.length === 0 ? (
            <p role="status" className="py-10 text-center text-small text-body">
              <Loader2 aria-hidden className="mx-auto h-5 w-5 animate-spin" />
              <span className="sr-only">Loading products</span>
            </p>
          ) : products.length === 0 ? (
            <p className="px-4 py-10 text-center text-small text-body">
              {search.trim() ? "No products match that." : "Nothing here."}
            </p>
          ) : (
            <ul aria-label="Products" className="space-y-0.5 p-2">
              {products.map((product) => {
                const current = selected?.id === product.id;
                return (
                  <li key={product.id}>
                    <button
                      type="button"
                      aria-current={current || undefined}
                      onClick={() => void openProduct(product)}
                      className={cn(
                        "flex min-h-18 w-full items-center gap-3 rounded-input px-3 py-2.5 text-left",
                        current ? "bg-mist ring-1 ring-inset ring-edge" : "hover:bg-canvas",
                      )}
                    >
                      <Thumb src={product.primary_image} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-base font-semibold text-ink">{product.name}</span>
                        <span className="block truncate text-small text-body">
                          {product.category_name} · {priceEach(product.base_price, product.unit)}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        {product.is_active ? <StockNote product={product} /> : <TonePill tone="neutral">Hidden</TonePill>}
                        {!product.has_image && <span className="text-caption text-body">No photo</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {more && (
            <div className="border-t border-border p-2">
              <Button variant="quiet" size="sm" className="w-full" loading={loading} onClick={() => void load(page + 1)}>
                Show more
              </Button>
            </div>
          )}
        </section>

        <section
          ref={editorRef}
          aria-label={selected ? selected.name : open === "new" ? "New product" : "Product"}
          className={cn(
            "min-w-0 rounded-card border border-border bg-white shadow-card",
            open === null && "max-lg:hidden",
          )}
        >
          {open !== null && (
            <div className="border-b border-border px-2 py-1 lg:hidden">
              <Button variant="quiet" size="sm" onClick={() => setOpen(null)}>
                <ChevronLeft aria-hidden className="h-4 w-4" /> All products
              </Button>
            </div>
          )}

          {open === null ? (
            <p className="px-6 py-20 text-center text-small text-body">
              Choose a product to edit it{canCreate ? ", or add a new one" : ""}.
            </p>
          ) : open === "new" ? (
            <ProductForm
              key="new"
              categories={categories}
              onCancel={() => setOpen(null)}
              onSaved={(saved, note) => {
                void load(1);
                void openProduct(saved).then(() => setMessage(note ?? `${saved.name} created.`));
              }}
            />
          ) : (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 pt-5 min-[760px]:px-6">
                <div className="min-w-0">
                  <h2 className="inline text-lead font-semibold text-ink">{open.name}</h2>
                  <span className="text-small text-body">
                    {" "}
                    · <span className="font-code">{open.sku}</span> · edited
                    {open.updated_by_name ? ` by ${open.updated_by_name}` : ""} {dayPhrase(new Date(open.updated_at))}
                  </span>
                </div>
                <a
                  href={site(`/shop/${open.category}/${open.slug}`)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-1.5 text-small font-semibold text-label underline-offset-4 hover:underline"
                >
                  View on the shop <ExternalLink aria-hidden className="h-4 w-4" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </div>

              <div className="grid gap-3 px-4 pt-4 min-[760px]:px-6 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                {main ? (
                  <figure className="relative aspect-4/3 overflow-hidden rounded-card bg-wash">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a signed URL from the API */}
                    <img src={main.image} alt={main.alt_text || open.name} className="h-full w-full object-cover" />
                    <TonePill tone="success" className="absolute left-3 top-3">
                      Main photo
                    </TonePill>
                    <figcaption className="absolute inset-x-3 bottom-3 flex flex-wrap gap-2">
                      {/* A second, fuller name for the input: the button says only "Replace". */}
                      <label htmlFor="replace-main" className="sr-only">
                        Replace the main photo
                      </label>
                      <FileInput
                        id="replace-main"
                        buttonLabel="Replace"
                        icon={RefreshCw}
                        accept={ACCEPTED}
                        showName={false}
                        disabled={busy}
                        onChange={(event) => {
                          chooseReplacement(main, event.target.files);
                          // So the same file can be chosen again after Cancel.
                          event.target.value = "";
                        }}
                      />
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busy}
                        onClick={() => setDeleting({ image: main, index: 1 })}
                      >
                        <Trash2 aria-hidden className="h-4 w-4" /> Remove
                        <span className="sr-only"> the main photo</span>
                      </Button>
                    </figcaption>
                  </figure>
                ) : null}

                <div
                  role="group"
                  aria-label="Add a photo"
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={onDrop}
                  className={cn(
                    "flex flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed p-4 text-center",
                    main ? "min-h-40" : "min-h-56 sm:col-span-2",
                    dragging ? "border-action bg-mist" : "border-control",
                  )}
                >
                  {busy ? (
                    <Loader2 aria-hidden className="h-6 w-6 animate-spin text-body" />
                  ) : (
                    <ImagePlus aria-hidden className="h-6 w-6 text-body" />
                  )}
                  <p className="text-small font-semibold text-label">{main ? "Add a photo" : "No photo yet"}</p>
                  <p className="max-w-[28ch] text-caption text-body">
                    Drop it here or choose a file. JPG, PNG, WebP or AVIF, up to 10 MB.
                    {!main && " The first one becomes the main photo."}
                  </p>
                  <FileInput
                    buttonLabel="Choose a file"
                    accept={ACCEPTED}
                    multiple
                    showName={false}
                    loading={busy}
                    onChange={(event) => {
                      const files = Array.from(event.target.files ?? []);
                      // So the same file can be chosen again after a failure.
                      event.target.value = "";
                      void addPhotos(files);
                    }}
                  />
                </div>
              </div>

              {others.length > 0 && (
                <ul aria-label="Other photos" className="grid grid-cols-2 gap-3 px-4 pt-3 min-[760px]:px-6 sm:grid-cols-4">
                  {others.map((image, at) => {
                    const index = at + 2;
                    return (
                      <li key={image.id} className="overflow-hidden rounded-card border border-border">
                        {/* eslint-disable-next-line @next/next/no-img-element -- a signed URL from the API */}
                        <img src={image.image} alt={image.alt_text || open.name} className="aspect-square w-full bg-wash object-cover" />
                        <div className="flex flex-col p-1">
                          <Button variant="quiet" size="sm" disabled={busy} onClick={() => void makeMain(image)}>
                            <Star aria-hidden className="h-4 w-4" /> Make main
                            <span className="sr-only"> (photo {index})</span>
                          </Button>
                          <Button
                            variant="quiet"
                            size="sm"
                            disabled={busy}
                            className="text-tone-danger"
                            onClick={() => setDeleting({ image, index })}
                          >
                            <Trash2 aria-hidden className="h-4 w-4" /> Remove
                            <span className="sr-only"> (photo {index})</span>
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              <ProductForm
                /* Remounts when the product, or its saved version, changes, so
                   nothing carries over and the save bar counts from what was
                   just saved. See the note on `ProductForm` itself. */
                key={`${open.slug}-${open.updated_at}`}
                product={open}
                categories={categories}
                onCancel={() => setOpen(null)}
                onSaved={(saved, note) => {
                  setOpen(saved);
                  setMessage(note ?? `${saved.name} saved.`);
                  void load(1);
                }}
              />

              <div className="space-y-6 border-t border-border p-4 min-[760px]:p-6">
                {/* Keyed on the slug so switching products builds a fresh panel
                    rather than showing the previous product's tiers until its
                    own request lands. */}
                <BulkTiers key={open.slug} slug={open.slug} unit={open.unit} />
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-input bg-canvas px-4 py-3">
                  <p className="text-small text-body">
                    A product that has been ordered cannot be deleted. Hide it from the shop instead.
                  </p>
                  <Button variant="danger-outline" size="sm" onClick={() => setDeleting("product")}>
                    Delete product
                  </Button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={deleting !== null}
        title={deleting === "product" ? "Delete product" : "Remove photo"}
        description={
          deleting === "product"
            ? `Delete ${selected?.name ?? "this product"}?`
            : deleting?.image.is_primary
              ? "Remove the main photo? The next photo becomes the main one."
              : "Remove this photo?"
        }
        confirmLabel={deleting === "product" ? "Delete product" : "Remove photo"}
        destructive
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          const target = deleting;
          setDeleting(null);
          if (target === "product") {
            if (selected) void removeProduct(selected);
          } else if (target) {
            void removePhoto(target.image);
          }
        }}
      />

      <ConfirmDialog
        open={replacing !== null}
        title="Replace the main photo"
        description={
          replacing && `Use ${replacing.file.name} as the main photo? The photo it replaces is removed.`
        }
        confirmLabel="Replace photo"
        busy={busy}
        onCancel={() => setReplacing(null)}
        onConfirm={() => {
          const target = replacing;
          setReplacing(null);
          if (target) void replaceMain(target.old, target.file);
        }}
      />
    </div>
  );
}
