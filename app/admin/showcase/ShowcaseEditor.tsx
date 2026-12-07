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

import { useState } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, Eye, EyeOff, Loader2, Plus, Trash2 } from "lucide-react";

import type { ShowcaseInput, StaffShowcase } from "@/lib/api/admin";
import { FormField } from "@/components/ui/FormField";
import { FormTextarea } from "@/components/ui/FormTextarea";
import { PHOTO_ACCEPT, photoProblem } from "@/lib/photo-upload";
import { SHOWCASE_PAGES, pageInfo, previewRecord, type BlockName } from "./catalogue";
import { ShowcasePreview } from "./ShowcasePreview";

type Row = Record<string, string | undefined>;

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
    hint: "The strip of numbers. Only figures you can stand behind.",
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
  const page = pageInfo(record.slug);
  const shown = page?.blocks ?? [];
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
    if (removeHero && !hero) input.remove_hero_image = true;
    void onSave(input, hero);
  }

  const draft: StaffShowcase = {
    ...record,
    title: title.trim() || record.title,
    summary,
    hero_image: removeHero ? null : record.hero_image,
    ...blocks,
  };

  return (
    <div className="mt-3 space-y-4">
      <form
        aria-label={`Edit ${record.title}`}
        onSubmit={submit}
        className="space-y-5 rounded-xl border border-gray-200 bg-gray-50 p-4"
      >
        <fieldset className="space-y-4">
          <legend className="mb-2 text-sm font-semibold text-gray-900">Top of the page</legend>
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
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Main photograph {record.hero_image ? "(replaces the current one)" : ""}
            </label>
            <div className="flex flex-wrap items-center gap-3">
              {record.hero_image && !removeHero && (
                <span className="relative h-14 w-20 overflow-hidden rounded-lg bg-gray-100">
                  <Image src={record.hero_image} alt="" fill sizes="80px" className="object-cover" />
                </span>
              )}
              <input
                id={`${prefix}-hero`}
                type="file"
                accept={PHOTO_ACCEPT}
                onChange={(e) => setHero(e.target.files?.[0])}
                className="block text-sm text-gray-700 file:mr-3 file:rounded-full file:border-0 file:bg-white file:px-4 file:py-2 file:text-sm file:font-medium file:text-gray-800 file:shadow-sm"
              />
              {record.hero_image && (
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={removeHero}
                    onChange={(e) => setRemoveHero(e.target.checked)}
                  />
                  Use the built-in photograph
                </label>
              )}
            </div>
            <p className="mt-1 text-xs text-gray-500">JPEG, PNG, WebP or AVIF, up to 10 MB.</p>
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
              <p className="mt-1 text-xs text-gray-500">
                Built-in order: {builtInOrder(record.kind)}.
              </p>
            </div>
            <label className="flex min-h-11 items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={inNav} onChange={(e) => setInNav(e.target.checked)} />
              In the header menu
            </label>
          </div>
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
          <p className="text-xs text-gray-500">
            This page has no{" "}
            {(["stats", "steps", "items", "faqs"] as BlockName[])
              .filter((name) => !shown.includes(name))
              .map((name) => BLOCK_SPECS[name].legend.toLowerCase())
              .join(", ")}{" "}
            section, so those are not offered here.
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={busy}
            className="flex items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-secondary disabled:opacity-50"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Save
          </button>
          <button
            type="button"
            aria-pressed={previewing}
            onClick={() => setPreviewing((on) => !on)}
            className="flex items-center gap-1.5 rounded-full border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-800 hover:bg-gray-100"
          >
            {previewing ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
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
          <p className="text-xs text-gray-500">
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
    <fieldset className="space-y-3 border-t border-gray-200 pt-4">
      <legend className="text-sm font-semibold text-gray-900">{spec.legend}</legend>
      <p className="text-xs text-gray-500">
        {spec.hint} Left empty, the page keeps its built-in {spec.legend.toLowerCase()}.
      </p>
      <ol className="space-y-3">
        {rows.map((row, index) => {
          const n = index + 1;
          const id = `${prefix}-${name}-${index}`;
          return (
            <li key={index} className="rounded-lg border border-gray-200 bg-white p-3">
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
                    <div key={field.key}>
                      <label
                        htmlFor={`${id}-${field.key}`}
                        className="mb-2 block text-sm font-medium text-gray-700"
                      >
                        {field.label} {n}
                      </label>
                      <input
                        id={`${id}-${field.key}`}
                        value={row[field.key] ?? ""}
                        maxLength={field.max}
                        onChange={(e) => edit(index, field.key, e.target.value)}
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                      />
                    </div>
                  ),
                )}
                {images && (
                  <div>
                    <label
                      htmlFor={`${id}-image`}
                      className="mb-2 block text-sm font-medium text-gray-700"
                    >
                      Photograph {n}
                    </label>
                    <select
                      id={`${id}-image`}
                      value={row.image_id ?? ""}
                      onChange={(e) => edit(index, "image_id", e.target.value)}
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                    >
                      <option value="">Built-in photograph</option>
                      {images.map((image, i) => (
                        <option key={image.id} value={image.id}>
                          Uploaded photograph {i + 1}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
              <div className="mt-2 flex gap-1">
                <button
                  type="button"
                  aria-label={`Move ${spec.noun} ${n} up`}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                  className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 disabled:opacity-30"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${spec.noun} ${n} down`}
                  disabled={index === rows.length - 1}
                  onClick={() => move(index, 1)}
                  className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 disabled:opacity-30"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${spec.noun} ${n}`}
                  onClick={() => onChange(rows.filter((_, i) => i !== index))}
                  className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        disabled={rows.length >= spec.limit}
        onClick={() => onChange([...rows, { ...blank }])}
        className="flex items-center gap-1.5 rounded-full border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-100 disabled:opacity-50"
      >
        <Plus className="h-4 w-4" /> Add {spec.noun}
      </button>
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
  return (
    <section
      aria-label="Product photographs"
      className="space-y-3 rounded-xl border border-gray-200 bg-white p-4"
    >
      <h3 className="text-sm font-semibold text-gray-900">Product photographs</h3>
      <p className="text-xs text-gray-500">
        Upload here, then choose one for each product above. A photograph a product uses cannot
        be deleted. Uploading saves the photograph at once, not your other changes.
      </p>
      {record.images.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {record.images.map((image, i) => (
            <li key={image.id} className="flex flex-col items-center gap-1 text-xs text-gray-600">
              <span className="relative h-16 w-16 overflow-hidden rounded-lg bg-gray-100">
                {image.image && (
                  <Image src={image.image} alt="" fill sizes="64px" className="object-cover" />
                )}
              </span>
              Uploaded photograph {i + 1}
              <button
                type="button"
                disabled={busy}
                aria-label={`Delete uploaded photograph ${i + 1}`}
                onClick={() => void onDeleteImage(image.id)}
                className="text-gray-500 hover:text-red-600 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div>
        <label htmlFor={`${prefix}-upload`} className="mb-2 block text-sm font-medium text-gray-700">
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
          className="block text-sm text-gray-700 file:mr-3 file:rounded-full file:border-0 file:bg-gray-100 file:px-4 file:py-2 file:text-sm file:font-medium file:text-gray-800"
        />
      </div>
    </section>
  );
}
