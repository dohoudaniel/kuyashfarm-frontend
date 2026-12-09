"use client";

/**
 * One service or project record: hero, blocks, photographs, preview
 * (Phase 6, CMS-7).
 *
 * Only the blocks the page shows are offered (see `catalogue.ts`). A block
 * left empty keeps the page's built-in section, so a page can be filled in
 * one section at a time. Limits match the server's (`showcase/blocks.py`);
 * the server checks again.
 */

import { useEffect, useState } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";

import { listStaffCategories, type ShowcaseInput, type StaffShowcase } from "@/lib/api/admin";
import type { ProjectStatus } from "@/lib/api/showcase";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field, Input, Select } from "@/components/ui/Field";
import { FormField } from "@/components/ui/FormField";
import { FormTextarea } from "@/components/ui/FormTextarea";
import { PHOTO_ACCEPT, photoProblem } from "@/lib/photo-upload";
import { SHOWCASE_PAGES, blocksFor, previewRecord, type BlockName } from "./catalogue";
import { ShowcasePreview } from "./ShowcasePreview";

type Row = Record<string, string | undefined>;

const FILE_INPUT =
  "block min-h-11 text-small text-body file:mr-3 file:min-h-11 file:rounded-input file:border file:border-control file:bg-white file:px-4 file:text-small file:font-medium file:text-ink";
const ICON_BUTTON =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-input text-body hover:bg-canvas hover:text-ink disabled:opacity-30";
const LABEL = "mb-2 block text-small font-medium text-ink";
const CHECKBOX_LABEL = "flex min-h-11 items-center gap-2 text-small text-ink";

interface FieldSpec {
  key: string;
  label: string;
  max: number;
  long?: boolean;
  optional?: boolean;
}

interface BlockSpec {
  legend: string;
  noun: string;
  limit: number;
  fields: FieldSpec[];
  hint: string;
}

const BLOCK_SPECS: Record<BlockName, BlockSpec> = {
  stats: {
    legend: "Figures",
    noun: "figure",
    limit: 12,
    fields: [
      { key: "value", label: "Figure", max: 30 },
      { key: "label", label: "What it counts", max: 60 },
    ],
    hint: "The strip of numbers. Stats appear exactly as entered; enter only numbers the farm stands behind.",
  },
  steps: {
    legend: "Process steps",
    noun: "step",
    limit: 20,
    fields: [
      { key: "title", label: "Step", max: 120 },
      { key: "text", label: "Description", max: 2000, long: true },
    ],
    hint: "In order. Some pages show the step's name only.",
  },
  items: {
    legend: "Products",
    noun: "product",
    limit: 40,
    fields: [
      { key: "name", label: "Name", max: 120 },
      { key: "text", label: "Description", max: 2000, long: true, optional: true },
    ],
    hint: "Without a photograph, an entry uses the built-in photograph in the same position.",
  },
  faqs: {
    legend: "Questions",
    noun: "question",
    limit: 30,
    fields: [
      { key: "question", label: "Question", max: 300 },
      { key: "answer", label: "Answer", max: 3000, long: true },
    ],
    hint: "Shown as a collapsible list.",
  },
};

type Blocks = Pick<StaffShowcase, BlockName>;

/** A project's stages (SP-2/SP-7); "" leaves it unset, and the page uses its built-in stage. */
const PROJECT_STATUSES: { value: ProjectStatus | ""; label: string }[] = [
  { value: "", label: "Not set" },
  { value: "PLANNING", label: "Planning" },
  { value: "DESIGN", label: "Design" },
  { value: "BUILDING", label: "Building" },
  { value: "OPEN", label: "Open" },
];

/** The server's limit on a project's target (SP-2). */
const TARGET_MAX = 60;

/**
 * The active shop categories, for a service's "Shop category" (SP-1/SP-7).
 * A failed read leaves only "None" and the current choice, so saving never
 * clears a category staff could not see.
 */
function useActiveCategories(enabled: boolean): { slug: string; name: string }[] {
  const [categories, setCategories] = useState<{ slug: string; name: string }[]>([]);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    listStaffCategories()
      .then((all) => {
        if (live) setCategories(all.filter((c) => c.is_active).map(({ slug, name }) => ({ slug, name })));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [enabled]);
  return categories;
}

/** "0 Crop Production, 1 Fisheries…": where each built-in page sits in the lists. */
function builtInOrder(kind: StaffShowcase["kind"]): string {
  return SHOWCASE_PAGES.filter((page) => page.kind === kind)
    .map((page, i) => `${i} ${page.label}`)
    .join(", ");
}

/** The first required field left blank, as a sentence, or "". */
function blockProblem(name: BlockName, rows: Row[]): string {
  const spec = BLOCK_SPECS[name];
  for (const [index, row] of rows.entries()) {
    for (const field of spec.fields) {
      if (!field.optional && !(row[field.key] ?? "").trim()) {
        return `${spec.legend}, entry ${index + 1}: fill in "${field.label}" or remove the entry.`;
      }
    }
  }
  return "";
}

export function ShowcaseEditor({
  record,
  busy,
  onInvalid,
  onSave,
  onUpload,
  onDeleteImage,
}: {
  record: StaffShowcase;
  busy: boolean;
  onInvalid: (problem: string) => void;
  onSave: (input: ShowcaseInput, hero?: File) => Promise<void>;
  onUpload: (file: File) => Promise<void>;
  onDeleteImage: (id: string) => Promise<void>;
}) {
  const shown = blocksFor(record);
  const isService = record.kind === "SERVICE";
  const isProject = record.kind === "PROJECT";
  const prefix = `showcase-${record.slug}`;

  const [title, setTitle] = useState(record.title);
  const [summary, setSummary] = useState(record.summary);
  const [position, setPosition] = useState(String(record.sort_order));
  const [inNav, setInNav] = useState(record.show_in_nav);
  const [hero, setHero] = useState<File | undefined>(undefined);
  const [removeHero, setRemoveHero] = useState(false);
  const [blocks, setBlocks] = useState<Blocks>({
    stats: record.stats,
    steps: record.steps,
    items: record.items,
    faqs: record.faqs,
  });
  const [previewing, setPreviewing] = useState(false);
  const [shopCategory, setShopCategory] = useState(record.shop_category ?? "");
  const [status, setStatus] = useState<ProjectStatus | "">(record.project_status);
  const [target, setTarget] = useState(record.project_target);
  const categories = useActiveCategories(isService);
  const categoryOptions = [
    { value: "", label: "None" },
    ...categories.map((c) => ({ value: c.slug, label: c.name })),
    // A category that is no longer active stays selectable until changed.
    ...(record.shop_category && !categories.some((c) => c.slug === record.shop_category)
      ? [{ value: record.shop_category, label: record.shop_category }]
      : []),
  ];

  function setBlock(name: BlockName, rows: Row[]) {
    setBlocks((current) => ({ ...current, [name]: rows }));
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const sortOrder = Number(position);
    if (!title.trim()) return onInvalid("The page needs a title.");
    if (!Number.isInteger(sortOrder) || sortOrder < 0) {
      return onInvalid("Position must be a whole number, 0 or more.");
    }
    if (hero) {
      const problem = photoProblem(hero);
      if (problem) return onInvalid(problem);
    }
    for (const name of shown) {
      const problem = blockProblem(name, blocks[name] as Row[]);
      if (problem) return onInvalid(problem);
    }
    const input: ShowcaseInput = {
      title: title.trim(),
      summary: summary.trim(),
      sort_order: sortOrder,
      show_in_nav: inNav,
      // An item with no photograph sends no id: the built-in one is used.
      items: blocks.items.map(({ name, text, image_id }) =>
        image_id ? { name, text, image_id } : { name, text },
      ),
      stats: blocks.stats,
      steps: blocks.steps,
      faqs: blocks.faqs,
    };
    // Each kind sends only its own fields: the server refuses the others.
    if (isService) input.shop_category = shopCategory || null;
    if (isProject) {
      input.project_status = status;
      input.project_target = target.trim();
    }
    if (removeHero && !hero) input.remove_hero_image = true;
    void onSave(input, hero);
  }

  const draft: StaffShowcase = {
    ...record,
    title: title.trim() || record.title,
    summary,
    hero_image: removeHero ? null : record.hero_image,
    shop_category: isService ? shopCategory || null : record.shop_category,
    project_status: isProject ? status : record.project_status,
    project_target: isProject ? target.trim() : record.project_target,
    ...blocks,
  };

  return (
    <div className="mt-3 space-y-4">
      <form
        aria-label={`Edit ${record.title}`}
        onSubmit={submit}
        className="space-y-5 rounded-input border border-border bg-canvas p-4"
      >
        <fieldset className="space-y-4">
          <legend className="mb-2 text-base font-semibold text-ink">Top of the page</legend>
          <FormField
            label="Title"
            name={`${prefix}-title`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <FormTextarea
            label="Summary"
            name={`${prefix}-summary`}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            rows={3}
            placeholder="Left empty, the page keeps its built-in introduction."
          />
          <div>
            <label
              htmlFor={`${prefix}-hero`}
              className={LABEL}
            >
              Main photograph {record.hero_image ? "(replaces the current one)" : ""}
            </label>
            <div className="flex flex-wrap items-center gap-3">
              {record.hero_image && !removeHero && (
                <span className="relative h-14 w-20 overflow-hidden rounded-input bg-white">
                  <Image src={record.hero_image} alt="" fill sizes="80px" className="object-cover" />
                </span>
              )}
              <input
                id={`${prefix}-hero`}
                type="file"
                accept={PHOTO_ACCEPT}
                onChange={(e) => setHero(e.target.files?.[0])}
                className={FILE_INPUT}
              />
              {record.hero_image && (
                <label className={CHECKBOX_LABEL}>
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-action"
                    checked={removeHero}
                    onChange={(e) => setRemoveHero(e.target.checked)}
                  />
                  Use the built-in photograph
                </label>
              )}
            </div>
            <p className="mt-1 text-caption text-body">JPEG, PNG, WebP or AVIF, up to 10 MB.</p>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <FormField
                label="Position (lower shows first)"
                name={`${prefix}-position`}
                type="number"
                value={position}
                onChange={(e) => setPosition(e.target.value)}
              />
              <p className="mt-1 text-caption text-body">
                Built-in order: {builtInOrder(record.kind)}.
              </p>
            </div>
            <label className={CHECKBOX_LABEL}>
              <input type="checkbox" className="h-4 w-4 accent-action" checked={inNav} onChange={(e) => setInNav(e.target.checked)} />
              In the header menu
            </label>
          </div>
          {isService && (
            <Field
              label="Shop category"
              id={`${prefix}-shop-category`}
              hint="Its in-stock products fill the page's products. None shows an enquiry button instead."
            >
              <Select
                value={shopCategory}
                onChange={(e) => setShopCategory(e.target.value)}
                options={categoryOptions}
              />
            </Field>
          )}
          {isProject && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Status"
                id={`${prefix}-status`}
                hint="Not set uses the page's built-in stage. Product links show only when the status is open."
              >
                <Select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ProjectStatus | "")}
                  options={PROJECT_STATUSES}
                />
              </Field>
              <Field
                label="Target"
                id={`${prefix}-target`}
                hint="Optional, in words, such as late 2027."
                counter={`${target.length}/${TARGET_MAX}`}
              >
                <Input value={target} maxLength={TARGET_MAX} onChange={(e) => setTarget(e.target.value)} />
              </Field>
            </div>
          )}
        </fieldset>

        {shown.map((name) => (
          <BlockList
            key={name}
            name={name}
            prefix={prefix}
            rows={blocks[name] as Row[]}
            onChange={(rows) => setBlock(name, rows)}
            images={name === "items" ? record.images : undefined}
          />
        ))}
        {shown.length < 4 && (
          <p className="text-small text-body">
            This page has no{" "}
            {(["stats", "steps", "items", "faqs"] as BlockName[])
              .filter((name) => !shown.includes(name))
              .map((name) => BLOCK_SPECS[name].legend.toLowerCase())
              .join(", ")}{" "}
            section, so those are not offered here.
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          <Button type="submit" size="sm" loading={busy}>
            Save
          </Button>
          <button
            type="button"
            aria-pressed={previewing}
            onClick={() => setPreviewing((on) => !on)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-pill border-2 border-action bg-white px-5 text-small font-semibold text-label hover:bg-action hover:text-white"
          >
            {previewing ? <EyeOff aria-hidden className="h-4 w-4" /> : <Eye aria-hidden className="h-4 w-4" />}
            {previewing ? "Hide preview" : "Preview"}
          </button>
        </div>
      </form>

      {shown.includes("items") && (
        <ItemPhotographs
          record={record}
          prefix={prefix}
          busy={busy}
          onInvalid={onInvalid}
          onUpload={onUpload}
          onDeleteImage={onDeleteImage}
        />
      )}

      {previewing && (
        <div className="space-y-2">
          <p className="text-small text-body">
            The public page with these changes, before saving. A new main photograph shows after
            you save it.
          </p>
          <ShowcasePreview record={previewRecord(draft)} />
        </div>
      )}
    </div>
  );
}

function BlockList({
  name,
  prefix,
  rows,
  onChange,
  images,
}: {
  name: BlockName;
  prefix: string;
  rows: Row[];
  onChange: (rows: Row[]) => void;
  images?: StaffShowcase["images"];
}) {
  const spec = BLOCK_SPECS[name];

  function edit(index: number, key: string, value: string) {
    onChange(rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)));
  }
  function move(index: number, by: number) {
    const next = [...rows];
    const [row] = next.splice(index, 1);
    next.splice(index + by, 0, row!);
    onChange(next);
  }
  const blank = Object.fromEntries(spec.fields.map((field) => [field.key, ""]));

  return (
    <fieldset className="space-y-3 border-t border-border pt-4">
      <legend className="text-base font-semibold text-ink">{spec.legend}</legend>
      <p className="text-small text-body">
        {spec.hint} Left empty, the page keeps its built-in {spec.legend.toLowerCase()}.
      </p>
      <ol className="space-y-3">
        {rows.map((row, index) => {
          const n = index + 1;
          const id = `${prefix}-${name}-${index}`;
          return (
            <li key={index} className="rounded-input border border-border bg-white p-3">
              <div className="grid gap-3 sm:grid-cols-2">
                {spec.fields.map((field) =>
                  field.long ? (
                    <FormTextarea
                      key={field.key}
                      label={`${field.label} ${n}`}
                      name={`${id}-${field.key}`}
                      value={row[field.key] ?? ""}
                      onChange={(e) => edit(index, field.key, e.target.value)}
                      rows={3}
                      maxLength={field.max}
                      className="sm:col-span-2"
                    />
                  ) : (
                    <Field key={field.key} label={`${field.label} ${n}`} id={`${id}-${field.key}`}>
                      <Input
                        value={row[field.key] ?? ""}
                        maxLength={field.max}
                        onChange={(e) => edit(index, field.key, e.target.value)}
                      />
                    </Field>
                  ),
                )}
                {images && (
                  <Field label={`Photograph ${n}`} id={`${id}-image`}>
                    <Select
                      value={row.image_id ?? ""}
                      onChange={(e) => edit(index, "image_id", e.target.value)}
                    >
                      <option value="">Built-in photograph</option>
                      {images.map((image, i) => (
                        <option key={image.id} value={image.id}>
                          Uploaded photograph {i + 1}
                        </option>
                      ))}
                    </Select>
                  </Field>
                )}
              </div>
              <div className="mt-2 flex gap-1">
                <button
                  type="button"
                  aria-label={`Move ${spec.noun} ${n} up`}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                  className={ICON_BUTTON}
                >
                  <ArrowUp aria-hidden className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${spec.noun} ${n} down`}
                  disabled={index === rows.length - 1}
                  onClick={() => move(index, 1)}
                  className={ICON_BUTTON}
                >
                  <ArrowDown aria-hidden className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${spec.noun} ${n}`}
                  onClick={() => onChange(rows.filter((_, i) => i !== index))}
                  className={`${ICON_BUTTON} hover:text-tone-danger`}
                >
                  <Trash2 aria-hidden className="h-4 w-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      <Button
        variant="secondary"
        size="sm"
        disabled={rows.length >= spec.limit}
        onClick={() => onChange([...rows, { ...blank }])}
      >
        <Plus aria-hidden className="h-4 w-4" /> Add {spec.noun}
      </Button>
    </fieldset>
  );
}

function ItemPhotographs({
  record,
  prefix,
  busy,
  onInvalid,
  onUpload,
  onDeleteImage,
}: {
  record: StaffShowcase;
  prefix: string;
  busy: boolean;
  onInvalid: (problem: string) => void;
  onUpload: (file: File) => Promise<void>;
  onDeleteImage: (id: string) => Promise<void>;
}) {
  /** The photograph the delete dialog is asking about, with its place in the list. */
  const [deleting, setDeleting] = useState<{ id: string; number: number } | null>(null);

  return (
    <section
      aria-label="Product photographs"
      className="space-y-3 rounded-input border border-border bg-white p-4"
    >
      <h3 className="text-base font-semibold text-ink">Product photographs</h3>
      <p className="text-small text-body">
        Upload here, then choose one for each product above. A photograph a product uses cannot
        be deleted. Uploading saves the photograph at once, not your other changes.
      </p>
      {record.images.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {record.images.map((image, i) => (
            <li key={image.id} className="flex flex-col items-center gap-1 text-caption text-body">
              <span className="relative h-16 w-16 overflow-hidden rounded-input bg-canvas">
                {image.image && (
                  <Image src={image.image} alt="" fill sizes="64px" className="object-cover" />
                )}
              </span>
              Uploaded photograph {i + 1}
              <button
                type="button"
                disabled={busy}
                aria-label={`Delete uploaded photograph ${i + 1}`}
                onClick={() => setDeleting({ id: image.id, number: i + 1 })}
                className={`${ICON_BUTTON} hover:text-tone-danger`}
              >
                <Trash2 aria-hidden className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div>
        <label htmlFor={`${prefix}-upload`} className={LABEL}>
          Add a photograph
        </label>
        <input
          id={`${prefix}-upload`}
          type="file"
          accept={PHOTO_ACCEPT}
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            const problem = photoProblem(file);
            if (problem) return onInvalid(problem);
            void onUpload(file);
          }}
          className={FILE_INPUT}
        />
      </div>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this photograph?"
        description={
          deleting &&
          `Delete uploaded photograph ${deleting.number}? A photograph a product uses cannot be deleted; choose another for that product first.`
        }
        confirmLabel="Delete photograph"
        destructive
        busy={busy}
        onConfirm={() => {
          const target = deleting;
          if (!target) return;
          void onDeleteImage(target.id).finally(() => setDeleting(null));
        }}
        onCancel={() => setDeleting(null)}
      />
    </section>
  );
}
