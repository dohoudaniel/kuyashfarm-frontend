"use client";

/**
 * Photos: the photographs on the public pages (Phase 6, CMS-8).
 *
 * - **Library:** staff upload photographs, each with alt text saying what it
 *   shows. A photograph a place uses cannot be deleted.
 * - **Places:** every spot on the public pages that shows a photograph,
 *   grouped by page. Staff choose a library photograph for a place, or go
 *   back to the built-in one. Pages refresh within moments of a change.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { ExternalLink, Trash2, Upload } from "lucide-react";

import { ApiError } from "@/lib/api/client";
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
} from "@/lib/api/admin";
import { DataScreen } from "@/components/admin/DataScreen";
import { PHOTO_ACCEPT, photoProblem } from "@/lib/photo-upload";
import { placesByPage } from "@/lib/site-photos/registry";

function describe(caught: unknown, fallback: string): string {
  return caught instanceof ApiError ? caught.message : fallback;
}

const INPUT =
  "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-green-600 focus:outline-none";
const BUTTON =
  "rounded-lg bg-green-700 px-3 py-2 text-sm font-medium text-white hover:bg-green-800 disabled:opacity-50";
const QUIET =
  "rounded-lg px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-50";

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

  const chosenByKey = useMemo(() => new Map(slots.map((slot) => [slot.key, slot])), [slots]);
  const groups = useMemo(() => placesByPage(), []);

  return (
    <DataScreen
      title="Photos"
      description="The photographs on the public pages. Upload to the library, then choose a photograph for any place. A place with nothing chosen shows its built-in photograph."
      loading={loading}
      error={error}
      message={message}
    >
      <section className="rounded-2xl bg-white p-6 shadow-sm" aria-labelledby="library-heading">
        <h2 id="library-heading" className="mb-4 text-lg font-semibold text-gray-900">
          Library
        </h2>

        <form onSubmit={upload} className="mb-6 grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
          <label className="text-sm text-gray-700">
            Photograph
            <input
              key={fileKey}
              type="file"
              accept={PHOTO_ACCEPT}
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="mt-1 block w-full text-sm"
            />
          </label>
          <label className="text-sm text-gray-700">
            Alt text (what it shows)
            <input
              value={altText}
              onChange={(event) => setAltText(event.target.value)}
              maxLength={200}
              placeholder="Hens in the laying house"
              className={`mt-1 ${INPUT}`}
            />
          </label>
          <label className="text-sm text-gray-700">
            Label (optional, for staff)
            <input
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              maxLength={120}
              className={`mt-1 ${INPUT}`}
            />
          </label>
          <button type="submit" disabled={busy} className={`${BUTTON} inline-flex items-center gap-1`}>
            <Upload className="h-4 w-4" /> Upload
          </button>
        </form>

        {photos.length === 0 ? (
          <p className="text-sm text-gray-500">No photographs yet. Every place shows its built-in photograph.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {photos.map((photo) => (
              <LibraryCard
                key={photo.id}
                photo={photo}
                busy={busy}
                onSave={(input) => void run(() => updateSitePhoto(photo.id, input), "Saved.")}
                onDelete={() => {
                  if (!window.confirm(`Delete “${photoName(photo)}” from the library?`)) return;
                  void run(() => deleteSitePhoto(photo.id), "Photograph deleted.");
                }}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm" aria-labelledby="places-heading">
        <h2 id="places-heading" className="mb-2 text-lg font-semibold text-gray-900">
          Places
        </h2>
        <p className="mb-4 text-sm text-gray-600" role="note">
          {slots.length} of {groups.reduce((n, g) => n + g.places.length, 0)} places show a
          photograph from the library. A service or project page record&apos;s own hero photograph
          still wins over its place here.
        </p>

        {groups.map(({ page, places }) => (
          <details
            key={page}
            className="border-t border-gray-100 py-2"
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
            <summary className="cursor-pointer py-2 text-sm font-semibold text-gray-900">
              {page}{" "}
              <span className="font-normal text-gray-500">
                ({places.filter((p) => chosenByKey.has(p.key)).length} of {places.length} chosen)
              </span>
            </summary>
            {openPages.has(page) && (
            <ul className="divide-y divide-gray-100">
              {places.map((place) => {
                const chosen = chosenByKey.get(place.key);
                const shown = chosen?.image ?? place.src;
                return (
                  <li key={place.key} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                    <span className="relative h-12 w-20 shrink-0 overflow-hidden rounded bg-gray-100">
                      <Image src={shown} alt="" fill sizes="80px" className="object-cover" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-gray-900">{place.label}</span>
                      <span className="block text-xs text-gray-500">
                        {chosen ? `Library: ${chosen.alt_text}` : "Built-in photograph"} · {place.key}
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
                      className="max-w-56 rounded-lg border border-gray-300 px-2 py-1 text-sm"
                    >
                      <option value="">{photos.length === 0 ? "Upload a photograph first" : "Choose from library…"}</option>
                      {photos.map((photo) => (
                        <option key={photo.id} value={photo.id}>
                          {photoName(photo)}
                        </option>
                      ))}
                    </select>
                    {chosen && (
                      <button
                        type="button"
                        disabled={busy}
                        className={QUIET}
                        onClick={() =>
                          void run(
                            () => clearPlace(place.key),
                            `${page}: ${place.label} shows its built-in photograph again.`,
                          )
                        }
                      >
                        Use the built-in photograph
                      </button>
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
    <li className="rounded-xl border border-gray-200 p-3">
      <div className="relative mb-3 aspect-video overflow-hidden rounded-lg bg-gray-100">
        {photo.url && (
          <Image src={photo.url} alt={photo.alt_text} fill sizes="320px" className="object-cover" />
        )}
      </div>
      <label className="block text-xs text-gray-600">
        Alt text
        <input
          value={altText}
          onChange={(event) => setAltText(event.target.value)}
          maxLength={200}
          className={`mt-1 ${INPUT}`}
        />
      </label>
      <label className="mt-2 block text-xs text-gray-600">
        Label
        <input
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          maxLength={120}
          className={`mt-1 ${INPUT}`}
        />
      </label>
      <p className="mt-2 text-xs text-gray-500">
        {photo.width}×{photo.height} ·{" "}
        {inUse ? `Used in ${photo.slot_count} place${photo.slot_count === 1 ? "" : "s"}: ${photo.slots.join(", ")}` : "Not used yet"}
      </p>
      <div className="mt-2 flex items-center justify-between">
        <button
          type="button"
          disabled={busy || !changed || !altText.trim()}
          onClick={() => onSave({ alt_text: altText.trim(), label: label.trim() })}
          className={QUIET}
        >
          Save
        </button>
        <span className="flex items-center gap-2">
          {photo.url && (
            <a
              href={photo.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${photoName(photo)} full size`}
              className="rounded-lg p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
          <button
            type="button"
            disabled={busy || inUse}
            title={inUse ? "Choose another photograph for its places first" : undefined}
            aria-label={`Delete ${photoName(photo)}`}
            onClick={onDelete}
            className="text-gray-500 hover:text-red-600 disabled:opacity-40"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </span>
      </div>
    </li>
  );
}
