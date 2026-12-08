"use client";

/**
 * Services and projects: the records behind the eleven public pages
 * (Phase 6, CMS-7).
 *
 * A page with no published record shows its built-in content. A record starts
 * as a draft; publishing it replaces the page's hero and the sections it
 * fills. Deleting it brings the built-in page back. Staff edit content, so
 * staff can open this screen; the API allows them (`IsStaff`).
 */

import { useCallback, useEffect, useState } from "react";
import { ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";

import { ApiError } from "@/lib/api/client";
import {
  createShowcase,
  deleteShowcase,
  deleteShowcaseImage,
  listStaffShowcase,
  updateShowcase,
  uploadShowcaseImage,
  type StaffShowcase,
} from "@/lib/api/admin";
import { DataScreen } from "@/components/admin/DataScreen";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field, Select } from "@/components/ui/Field";
import { StatusPill } from "@/components/ui/StatusPill";
import { publishedStatus } from "@/components/ui/status";
import { builtInPosition } from "@/lib/showcase";
import { SHOWCASE_PAGES, pageInfo } from "./catalogue";
import { ShowcaseEditor } from "./ShowcaseEditor";

const ICON_BUTTON =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-input text-body hover:bg-canvas hover:text-ink disabled:opacity-50";

function describe(caught: unknown, fallback: string): string {
  return caught instanceof ApiError ? caught.message : fallback;
}

const KINDS = [
  { kind: "SERVICE", heading: "Services", plural: "services", where: "The menu, footer and home page list" },
  { kind: "PROJECT", heading: "Projects", plural: "projects", where: "The menu lists" },
] as const;

export default function ShowcaseClient() {
  const [records, setRecords] = useState<StaffShowcase[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [newSlug, setNewSlug] = useState("");
  // The record waiting on the delete dialog.
  const [deleting, setDeleting] = useState<StaffShowcase | null>(null);

  const load = useCallback(async () => {
    try {
      setRecords(await listStaffShowcase());
      setError("");
    } catch (caught) {
      setError(describe(caught, "Could not load the pages."));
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

  const recorded = new Set(records.map((record) => record.slug));
  const available = SHOWCASE_PAGES.filter((page) => !recorded.has(page.slug));

  return (
    <DataScreen
      title="Services and projects"
      description="The words, figures and photographs on the service and project pages. A page with no published record shows its built-in content."
      loading={loading}
      error={error}
      message={message}
    >
      {KINDS.map(({ kind, heading, plural, where }) => {
        const ofKind = records.filter((record) => record.kind === kind);
        return (
          <section key={kind} className="rounded-card bg-white p-5 shadow-card">
            <h2 className="mb-2 text-lead font-semibold text-ink">{heading}</h2>
            <p className="mb-4 text-small text-body" role="note">
              {where} every one of the {plural}. A published record renames its page there
              and can move it (position) or take it out of the menu; the others keep their
              built-in entries.
            </p>
            {ofKind.length === 0 ? (
              <p className="text-small text-body">No records yet.</p>
            ) : (
              <ul className="divide-y divide-border">
                {ofKind.map((record) => {
                  const page = pageInfo(record.slug);
                  return (
                    <li key={record.id} className="py-2 text-small text-ink">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="min-w-0">
                          <strong className="font-semibold">{record.title}</strong>{" "}
                          <StatusPill kind="published" status={publishedStatus(record.is_published)} />{" "}
                          <span className="text-body">
                            {"position "}
                            {record.sort_order}
                            {!record.show_in_nav && " · not in the menu"}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1">
                          {page && (
                            <a
                              href={page.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Open the ${record.title} page`}
                              className={ICON_BUTTON}
                            >
                              <ExternalLink aria-hidden className="h-4 w-4" />
                            </a>
                          )}
                          <button
                            type="button"
                            aria-label={`Edit ${record.title}`}
                            aria-expanded={editing === record.slug}
                            onClick={() =>
                              setEditing((current) =>
                                current === record.slug ? null : record.slug,
                              )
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
                                () =>
                                  updateShowcase(record.slug, {
                                    is_published: !record.is_published,
                                  }),
                                record.is_published
                                  ? `${record.title} is unpublished. The page shows its built-in content.`
                                  : `${record.title} is published.`,
                              )
                            }
                          >
                            {record.is_published ? "Unpublish" : "Publish"}
                          </Button>
                          <button
                            type="button"
                            disabled={busy}
                            aria-label={`Delete ${record.title}`}
                            onClick={() => setDeleting(record)}
                            className={`${ICON_BUTTON} hover:text-tone-danger`}
                          >
                            <Trash2 aria-hidden className="h-4 w-4" />
                          </button>
                        </span>
                      </div>

                      {editing === record.slug && (
                        <ShowcaseEditor
                          record={record}
                          busy={busy}
                          onInvalid={(problem) => {
                            setMessage("");
                            setError(problem);
                          }}
                          onSave={async (input, hero) => {
                            await run(
                              () => updateShowcase(record.slug, input, hero),
                              `${record.title} saved.`,
                            );
                          }}
                          onUpload={async (file) => {
                            await run(
                              () => uploadShowcaseImage(record.slug, file),
                              "Photograph uploaded. Choose it for a product, then save.",
                            );
                          }}
                          onDeleteImage={async (id) => {
                            await run(
                              () => deleteShowcaseImage(record.slug, id),
                              "Photograph deleted.",
                            );
                          }}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}

      {available.length > 0 && (
        <section className="rounded-card bg-white p-5 shadow-card">
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Start a record for" id="showcase-new">
              <Select value={newSlug} onChange={(e) => setNewSlug(e.target.value)}>
                <option value="">Choose a page…</option>
                {available.map((page) => (
                  <option key={page.slug} value={page.slug}>
                    {page.label} ({page.kind === "SERVICE" ? "service" : "project"})
                  </option>
                ))}
              </Select>
            </Field>
            <Button
              size="sm"
              disabled={busy || !newSlug}
              onClick={() => {
                const page = pageInfo(newSlug);
                if (!page) return;
                void run(async () => {
                  await createShowcase({
                    kind: page.kind,
                    slug: page.slug,
                    title: page.label,
                    // Its built-in place, so publishing it moves nothing.
                    sort_order: builtInPosition(page.slug) ?? 0,
                  });
                  setNewSlug("");
                  setEditing(page.slug);
                }, `A draft for ${page.label} is ready. Nothing changes on the site until you publish it.`);
              }}
            >
              <Plus aria-hidden className="h-4 w-4" /> Start draft
            </Button>
          </div>
        </section>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title="Delete record"
        description={
          deleting
            ? `Delete the record for ${deleting.title}? Its words and photographs are lost and the page goes back to its built-in content.`
            : undefined
        }
        confirmLabel="Delete record"
        destructive
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          const record = deleting;
          void run(async () => {
            await deleteShowcase(record.slug);
            if (editing === record.slug) setEditing(null);
          }, `${record.title} deleted. The page shows its built-in content.`).then(() => setDeleting(null));
        }}
      />
    </DataScreen>
  );
}
