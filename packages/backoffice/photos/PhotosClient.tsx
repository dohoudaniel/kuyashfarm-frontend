"use client";

/**
 * Photos: the photographs on the public pages (Phase 6, CMS-8).
 *
 * - **Library:** staff upload photographs, each with alt text saying what it
 *   shows. A photograph a place uses cannot be deleted.
 * - **Places:** every spot on the public pages that shows a photograph,
 *   grouped by page. Staff choose a library photograph for a place, or go
 *   back to the built-in one. Pages refresh within moments of a change.
 *   Each place can also take a new photograph directly: it is uploaded to
 *   the library and chosen for the place in one step, so staff never have to
 *   find the library first.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { ExternalLink, Trash2, Upload } from "lucide-react";

import { ApiError } from "@kuyash/api/client";
import {
  choosePhotoForPlace,
  clearPlace,
  deleteSitePhoto,
  listPhotoSlots,
  listSitePhotos,
  updateSitePhoto,
  uploadSitePhoto,
  type StaffPhotoSlot,
  type StaffSitePhoto,
} from "@kuyash/api/admin";
import { DataScreen } from "../parts/DataScreen";
import { Button } from "@kuyash/ui/Button";
import { IconButton } from "@kuyash/ui/IconButton";
import { ConfirmDialog } from "@kuyash/ui/ConfirmDialog";
import { Field, Input } from "@kuyash/ui/Field";
import { FileInput } from "@kuyash/ui/FileInput";
import { PHOTO_ACCEPT, photoProblem } from "@kuyash/api/photo-upload";
import { placesByPage } from "@kuyash/site-kit/site-photos/registry";

function describe(caught: unknown, fallback: string): string {
  return caught instanceof ApiError ? caught.message : fallback;
}

const PANEL = "rounded-card bg-white p-5 shadow-card";
function photoName(photo: StaffSitePhoto): string {
  return photo.label || photo.alt_text;
}

export default function PhotosClient() {
  const [photos, setPhotos] = useState<StaffSitePhoto[]>([]);
  const [slots, setSlots] = useState<StaffPhotoSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [file, setFile] = useState<File | null>(null);
  const [altText, setAltText] = useState("");
  const [label, setLabel] = useState("");
  const [fileKey, setFileKey] = useState(0);
  // A page's places render only while its section is open: there are
  // nearly two hundred, each with a picker listing the whole library.
  const [openPages, setOpenPages] = useState<Set<string>>(new Set());
  // The photograph waiting on the delete dialog.
  const [deleting, setDeleting] = useState<StaffSitePhoto | null>(null);
  // The place whose own upload form is open, and that form's fields.
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [placeFile, setPlaceFile] = useState<File | null>(null);
  const [placeAlt, setPlaceAlt] = useState("");
  // Shown inside the place's form: the page's own alert is far above it.
  const [placeError, setPlaceError] = useState("");

  const load = useCallback(async () => {
    try {
      const [library, chosen] = await Promise.all([listSitePhotos(), listPhotoSlots()]);
      setPhotos(library);
      setSlots(chosen);
      setError("");
    } catch (caught) {
      setError(describe(caught, "Could not load the photographs."));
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
      await load();
      return true;
    } catch (caught) {
      setError(describe(caught, "That did not work."));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function upload(event: React.FormEvent) {
    event.preventDefault();
    if (!file) return setError("Choose a photograph to upload.");
    const problem = photoProblem(file);
    if (problem) return setError(problem);
    if (!altText.trim()) return setError("Say what the photograph shows (alt text).");
    const done = await run(
      () => uploadSitePhoto(file, { alt_text: altText.trim(), label: label.trim() }),
      "Photograph added to the library. Choose it for a place below.",
    );
    if (done) {
      setFile(null);
      setAltText("");
      setLabel("");
      setFileKey((k) => k + 1);
    }
  }

  function openPlaceUpload(key: string) {
    setUploadingKey(key);
    setPlaceFile(null);
    setPlaceAlt("");
    setPlaceError("");
  }

  async function uploadIntoPlace(event: React.FormEvent, key: string, page: string, label: string) {
    event.preventDefault();
    if (!placeFile) return setPlaceError("Choose a photograph to upload.");
    const problem = photoProblem(placeFile);
    if (problem) return setPlaceError(problem);
    const alt = placeAlt.trim();
    if (!alt) return setPlaceError("Say what the photograph shows (alt text).");
    setBusy(true);
    setMessage("");
    setPlaceError("");
    try {
      const photo = await uploadSitePhoto(placeFile, { alt_text: alt, label: "" });
      await choosePhotoForPlace(key, photo.id);
      setUploadingKey(null);
      setMessage(`${page}: ${label} updated. The page refreshes within moments.`);
      await load();
    } catch (caught) {
      setPlaceError(describe(caught, "The photograph could not be uploaded."));
      // The upload may have landed before the choice failed: show the library as it is.
      await load();
    } finally {
      setBusy(false);
    }
  }

  const chosenByKey = useMemo(() => new Map(slots.map((slot) => [slot.key, slot])), [slots]);
  const groups = useMemo(() => placesByPage(), []);

  return (
    <DataScreen
      title="Site photos"
      description="The photographs on the public pages. Upload a new photograph straight into any place, or choose one already in the library. A place with nothing chosen shows its built-in photograph."
      loading={loading}
      error={error}
      message={message}
    >
      <section className={PANEL} aria-labelledby="library-heading">
        <h2 id="library-heading" className="mb-4 text-lead font-semibold text-ink">
          Library
        </h2>

        <form onSubmit={upload} className="mb-6 grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
          <Field label="Photograph" id="library-photo-file">
            <FileInput
              id="library-photo-file"
              key={fileKey}
              buttonLabel="Choose a photograph"
              accept={PHOTO_ACCEPT}
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
          </Field>
          <Field label="Alt text (what it shows)">
            <Input
              value={altText}
              onChange={(event) => setAltText(event.target.value)}
              maxLength={200}
              placeholder="Hens in the laying house"
            />
          </Field>
          <Field label="Label (optional, for staff)">
            <Input value={label} onChange={(event) => setLabel(event.target.value)} maxLength={120} />
          </Field>
          <Button type="submit" size="sm" disabled={busy} className="rounded-input">
            <Upload aria-hidden className="h-4 w-4" /> Upload
          </Button>
        </form>

        {photos.length === 0 ? (
          <p className="text-small text-body">No photographs yet. Every place shows its built-in photograph.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {photos.map((photo) => (
              <LibraryCard
                key={photo.id}
                photo={photo}
                busy={busy}
                onSave={(input) => void run(() => updateSitePhoto(photo.id, input), "Saved.")}
                onDelete={() => setDeleting(photo)}
              />
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete photo"
        description={deleting ? `Delete “${photoName(deleting)}” from the library?` : undefined}
        confirmLabel="Delete photo"
        destructive
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          const photo = deleting;
          void run(() => deleteSitePhoto(photo.id), "Photograph deleted.").then(() => setDeleting(null));
        }}
      />

      <section className={PANEL} aria-labelledby="places-heading">
        <h2 id="places-heading" className="mb-2 text-lead font-semibold text-ink">
          Places
        </h2>
        <p className="mb-4 text-small text-body" role="note">
          {slots.length} of {groups.reduce((n, g) => n + g.places.length, 0)} places show a
          photograph from the library. A service or project page record&apos;s own hero photograph
          still wins over its place here.
        </p>

        {groups.map(({ page, places }) => (
          <details
            key={page}
            className="border-t border-border"
            onToggle={(event) => {
              const open = event.currentTarget.open;
              setOpenPages((current) => {
                const next = new Set(current);
                if (open) next.add(page);
                else next.delete(page);
                return next;
              });
            }}
          >
            <summary className="flex min-h-11 cursor-pointer items-center gap-1 text-small font-semibold text-ink">
              {page}{" "}
              <span className="font-normal text-body">
                ({places.filter((p) => chosenByKey.has(p.key)).length} of {places.length} chosen)
              </span>
            </summary>
            {openPages.has(page) && (
            <ul className="divide-y divide-border">
              {places.map((place) => {
                const chosen = chosenByKey.get(place.key);
                const shown = chosen?.image ?? place.src;
                return (
                  <li key={place.key} className="flex flex-wrap items-center gap-3 py-3 text-small">
                    <span className="relative h-12 w-20 shrink-0 overflow-hidden rounded-input bg-canvas">
                      <Image src={shown} alt="" fill sizes="80px" className="object-cover" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-ink">{place.label}</span>
                      <span className="block text-caption text-body">
                        {chosen ? `Library: ${chosen.alt_text}` : "Built-in photograph"} ·{" "}
                        <span className="font-code">{place.key}</span>
                      </span>
                    </span>
                    <label className="sr-only" htmlFor={`place-${place.key}`}>
                      Photograph for {page}: {place.label}
                    </label>
                    <select
                      id={`place-${place.key}`}
                      disabled={busy || photos.length === 0}
                      value={chosen?.photo ?? ""}
                      onChange={(event) => {
                        const id = event.target.value;
                        if (!id) return;
                        void run(
                          () => choosePhotoForPlace(place.key, id),
                          `${page}: ${place.label} updated. The page refreshes within moments.`,
                        );
                      }}
                      className="min-h-11 max-w-56 rounded-input border border-control bg-white px-3 text-small text-ink focus:outline-none focus:ring-2 focus:ring-action disabled:opacity-60"
                    >
                      <option value="">{photos.length === 0 ? "Library is empty" : "Choose from library…"}</option>
                      {photos.map((photo) => (
                        <option key={photo.id} value={photo.id}>
                          {photoName(photo)}
                        </option>
                      ))}
                    </select>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy}
                      aria-label={`Upload a photograph for ${page}: ${place.label}`}
                      aria-expanded={uploadingKey === place.key}
                      onClick={() =>
                        uploadingKey === place.key ? setUploadingKey(null) : openPlaceUpload(place.key)
                      }
                    >
                      <Upload aria-hidden className="h-4 w-4" /> Upload new
                    </Button>
                    {chosen && (
                      <Button
                        variant="quiet"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          void run(
                            () => clearPlace(place.key),
                            `${page}: ${place.label} shows its built-in photograph again.`,
                          )
                        }
                      >
                        Use the built-in photograph
                      </Button>
                    )}
                    {uploadingKey === place.key && (
                      <form
                        aria-label={`Upload a photograph for ${page}: ${place.label}`}
                        onSubmit={(event) => void uploadIntoPlace(event, place.key, page, place.label)}
                        className="grid w-full gap-3 rounded-input bg-canvas p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
                      >
                        <Field label="New photograph" id={`upload-${place.key}`}>
                          <FileInput
                            id={`upload-${place.key}`}
                            buttonLabel="Choose a photograph"
                            accept={PHOTO_ACCEPT}
                            onChange={(event) => setPlaceFile(event.target.files?.[0] ?? null)}
                          />
                        </Field>
                        <Field label="What it shows" id={`upload-alt-${place.key}`}>
                          <Input
                            id={`upload-alt-${place.key}`}
                            value={placeAlt}
                            onChange={(event) => setPlaceAlt(event.target.value)}
                            maxLength={200}
                            placeholder="Hens in the laying house"
                          />
                        </Field>
                        {placeError && (
                          <p role="alert" className="text-small text-tone-danger sm:col-span-3">
                            {placeError}
                          </p>
                        )}
                        <span className="flex gap-2">
                          <Button type="submit" size="sm" disabled={busy} className="rounded-input">
                            Upload and use
                          </Button>
                          <Button type="button" variant="quiet" size="sm" onClick={() => setUploadingKey(null)}>
                            Cancel
                          </Button>
                        </span>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
            )}
          </details>
        ))}
      </section>
    </DataScreen>
  );
}

function LibraryCard({
  photo,
  busy,
  onSave,
  onDelete,
}: {
  photo: StaffSitePhoto;
  busy: boolean;
  onSave: (input: { alt_text: string; label: string }) => void;
  onDelete: () => void;
}) {
  const [altText, setAltText] = useState(photo.alt_text);
  const [label, setLabel] = useState(photo.label);
  const changed = altText.trim() !== photo.alt_text || label.trim() !== photo.label;
  const inUse = photo.slot_count > 0;

  return (
    <li className="rounded-card border border-border p-3">
      <div className="relative mb-3 aspect-video overflow-hidden rounded-input bg-canvas">
        {photo.url && (
          <Image src={photo.url} alt={photo.alt_text} fill sizes="320px" className="object-cover" />
        )}
      </div>
      <Field label="Alt text">
        <Input value={altText} onChange={(event) => setAltText(event.target.value)} maxLength={200} />
      </Field>
      <Field label="Label" className="mt-2">
        <Input value={label} onChange={(event) => setLabel(event.target.value)} maxLength={120} />
      </Field>
      <p className="mt-2 text-caption text-body">
        {photo.width}×{photo.height} ·{" "}
        {inUse ? `Used in ${photo.slot_count} place${photo.slot_count === 1 ? "" : "s"}: ${photo.slots.join(", ")}` : "Not used yet"}
      </p>
      <div className="mt-2 flex items-center justify-between">
        <Button
          variant="secondary"
          size="sm"
          disabled={busy || !changed || !altText.trim()}
          onClick={() => onSave({ alt_text: altText.trim(), label: label.trim() })}
        >
          Save
        </Button>
        <span className="flex items-center gap-1">
          {photo.url && (
            <IconButton
              icon={ExternalLink}
              label={`Open ${photoName(photo)} full size`}
              newTab
              href={photo.url}
            />
          )}
          <IconButton
            icon={Trash2}
            label={`Delete ${photoName(photo)}`}
            tone="danger"
            disabled={busy || inUse}
            title={inUse ? "Choose another photograph for its places first" : undefined}
            onClick={onDelete}
          />
        </span>
      </div>
    </li>
  );
}
