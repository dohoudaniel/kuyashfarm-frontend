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
import { builtInPosition } from "@/lib/showcase";
import { SHOWCASE_PAGES, pageInfo } from "./catalogue";
import { ShowcaseEditor } from "./ShowcaseEditor";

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
      title="Services & projects"
      description="The words, figures and photographs on the service and project pages. A page with no published record shows its built-in content."
      loading={loading}
      error={error}
      message={message}
    >
      {KINDS.map(({ kind, heading, plural, where }) => {
        const ofKind = records.filter((record) => record.kind === kind);
        return (
          <section key={kind} className="rounded-2xl bg-white p-6 shadow-sm">
            <h2 className="mb-2 text-lg font-semibold text-gray-900">{heading}</h2>
            <p className="mb-4 text-sm text-gray-600" role="note">
              {where} every one of the {plural}. A published record renames its page there
              and can move it (position) or take it out of the menu; the others keep their
              built-in entries.
            </p>
            {ofKind.length === 0 ? (
              <p className="text-sm text-gray-500">No records yet.</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {ofKind.map((record) => {
                  const page = pageInfo(record.slug);
                  return (
                    <li key={record.id} className="py-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="min-w-0">
                          <strong>{record.title}</strong>{" "}
                          <span className="text-gray-500">
                            {record.is_published ? "Published" : "Draft"}
                            {" · position "}
                            {record.sort_order}
                            {!record.show_in_nav && " · not in the menu"}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          {page && (
                            <a
                              href={page.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Open the ${record.title} page`}
                              className="rounded-lg p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                            >
                              <ExternalLink className="h-4 w-4" />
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
                            className="rounded-lg p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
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
                            className="rounded-lg px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-50"
                          >
                            {record.is_published ? "Unpublish" : "Publish"}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            aria-label={`Delete ${record.title}`}
                            onClick={() => {
                              if (
                                !window.confirm(
                                  `Delete the record for ${record.title}? Its words and photographs are lost and the page goes back to its built-in content.`,
                                )
                              )
                                return;
                              void run(async () => {
                                await deleteShowcase(record.slug);
                                if (editing === record.slug) setEditing(null);
                              }, `${record.title} deleted. The page shows its built-in content.`);
                            }}
                            className="text-gray-500 hover:text-red-600 disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" />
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
        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="showcase-new" className="mb-2 block text-sm font-medium text-gray-700">
                Start a record for
              </label>
              <select
                id="showcase-new"
                value={newSlug}
                onChange={(e) => setNewSlug(e.target.value)}
                className="rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
              >
                <option value="">Choose a page…</option>
                {available.map((page) => (
                  <option key={page.slug} value={page.slug}>
                    {page.label} ({page.kind === "SERVICE" ? "service" : "project"})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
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
              className="flex items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-secondary disabled:opacity-50"
            >
              <Plus className="h-4 w-4" /> Start draft
            </button>
          </div>
        </section>
      )}
    </DataScreen>
  );
}
