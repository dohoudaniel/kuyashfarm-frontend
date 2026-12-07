"use client";

/**
 * What the public academy pages show, edited in the back office (Phase 6, CMS-4).
 *
 * A class page renders a cover, a full description, topics, what the fee
 * includes, format, level and duration; an instructor card renders a photo,
 * bio and specialties. All of it used to be reachable only through Django
 * admin, which is off in production.
 *
 * Lists (topics, inclusions, specialties) are typed one per line: a blank
 * line is dropped rather than saved as an empty bullet.
 */

import { useState } from "react";
import Image from "next/image";
import { Loader2 } from "lucide-react";

import type { ClassInput, StaffAcademyClass, StaffInstructor } from "@/lib/api/admin";
import { FormField } from "@/components/ui/FormField";
import { FormSelect } from "@/components/ui/FormSelect";
import { FormTextarea } from "@/components/ui/FormTextarea";
import { PHOTO_ACCEPT, photoProblem } from "@/lib/photo-upload";

const FORMATS = [
  { value: "IN_PERSON", label: "In person" },
  { value: "ONLINE", label: "Online" },
  { value: "HYBRID", label: "Hybrid" },
];

const LEVELS = [
  { value: "ALL_LEVELS", label: "All levels" },
  { value: "BEGINNER", label: "Beginner" },
  { value: "INTERMEDIATE", label: "Intermediate" },
  { value: "ADVANCED", label: "Advanced" },
];

function lines(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function PhotoInput({
  id,
  label,
  current,
  onChange,
}: {
  id: string;
  label: string;
  current: string | null;
  onChange: (file: File | undefined) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-gray-700">
        {label}
        {current ? " (replaces the current one)" : ""}
      </label>
      <div className="flex flex-wrap items-center gap-4">
        {current && (
          <span className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-gray-100">
            <Image src={current} alt="" fill sizes="96px" className="object-cover" />
          </span>
        )}
        <input
          id={id}
          type="file"
          accept={PHOTO_ACCEPT}
          onChange={(event) => onChange(event.target.files?.[0])}
          className="block text-sm text-gray-700 file:mr-3 file:rounded-full file:border-0 file:bg-white file:px-4 file:py-2 file:text-sm file:font-medium file:text-gray-800 file:shadow-sm"
        />
      </div>
      <p className="mt-1 text-xs text-gray-500">JPEG, PNG, WebP or AVIF, up to 10 MB.</p>
    </div>
  );
}

function SaveButton({ busy, children }: { busy: boolean; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="flex items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-secondary disabled:opacity-50"
    >
      {busy && <Loader2 className="h-4 w-4 animate-spin" />} {children}
    </button>
  );
}

export function ClassPageEditor({
  entry,
  busy,
  onInvalid,
  onSave,
}: {
  entry: StaffAcademyClass;
  busy: boolean;
  onInvalid: (problem: string) => void;
  onSave: (input: ClassInput, photo?: File) => void;
}) {
  const [longDescription, setLongDescription] = useState(entry.long_description ?? "");
  const [topics, setTopics] = useState((entry.topics ?? []).join("\n"));
  const [includes, setIncludes] = useState((entry.includes ?? []).join("\n"));
  const [format, setFormat] = useState<string>(entry.format ?? "IN_PERSON");
  const [level, setLevel] = useState<string>(entry.level ?? "ALL_LEVELS");
  const [duration, setDuration] = useState(entry.duration ?? "");
  const [photo, setPhoto] = useState<File | undefined>(undefined);
  const id = `class-${entry.slug}`;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const problem = photo ? photoProblem(photo) : "";
    if (problem) {
      onInvalid(problem);
      return;
    }
    onSave(
      {
        long_description: longDescription.trim(),
        topics: lines(topics),
        includes: lines(includes),
        format: format as StaffAcademyClass["format"],
        level: level as StaffAcademyClass["level"],
        duration: duration.trim(),
      },
      photo,
    );
  }

  return (
    <form
      aria-label={`Page for ${entry.title}`}
      onSubmit={submit}
      className="mt-3 w-full space-y-4 rounded-xl border border-gray-200 bg-gray-50 p-4"
    >
      <PhotoInput
        id={`${id}-photo`}
        label="Cover photograph"
        current={entry.image_url || null}
        onChange={setPhoto}
      />
      <FormTextarea
        label="Full description"
        name={`${id}-long`}
        value={longDescription}
        rows={5}
        onChange={(e) => setLongDescription(e.target.value)}
        placeholder="What the class covers and who it is for. Shown on the class page."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormTextarea
          label="Topics (one per line)"
          name={`${id}-topics`}
          value={topics}
          rows={4}
          onChange={(e) => setTopics(e.target.value)}
        />
        <FormTextarea
          label="What is included (one per line)"
          name={`${id}-includes`}
          value={includes}
          rows={4}
          onChange={(e) => setIncludes(e.target.value)}
          placeholder="e.g. Lunch"
        />
        <FormSelect
          label="Format"
          name={`${id}-format`}
          value={format}
          onChange={(e) => setFormat(e.target.value)}
          options={FORMATS}
        />
        <FormSelect
          label="Level"
          name={`${id}-level`}
          value={level}
          onChange={(e) => setLevel(e.target.value)}
          options={LEVELS}
        />
        <FormField
          label="Duration"
          name={`${id}-duration`}
          value={duration}
          onChange={(e) => setDuration(e.target.value)}
          placeholder="e.g. 3 hours"
        />
      </div>
      <SaveButton busy={busy}>Save page</SaveButton>
    </form>
  );
}

export function InstructorEditor({
  person,
  busy,
  onInvalid,
  onSave,
}: {
  person: StaffInstructor;
  busy: boolean;
  onInvalid: (problem: string) => void;
  onSave: (input: Partial<Omit<StaffInstructor, "id" | "photo">>, photo?: File) => void;
}) {
  const [name, setName] = useState(person.name);
  const [title, setTitle] = useState(person.title ?? "");
  const [bio, setBio] = useState(person.bio ?? "");
  const [specialties, setSpecialties] = useState((person.specialties ?? []).join("\n"));
  const [photo, setPhoto] = useState<File | undefined>(undefined);
  const id = `instructor-${person.id}`;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (name.trim().length < 2) {
      onInvalid("An instructor needs a name.");
      return;
    }
    const problem = photo ? photoProblem(photo) : "";
    if (problem) {
      onInvalid(problem);
      return;
    }
    onSave(
      {
        name: name.trim(),
        title: title.trim(),
        bio: bio.trim(),
        specialties: lines(specialties),
      },
      photo,
    );
  }

  return (
    <form
      aria-label={`Profile of ${person.name}`}
      onSubmit={submit}
      className="mt-3 w-full space-y-4 rounded-xl border border-gray-200 bg-gray-50 p-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Name" name={`${id}-name`} value={name}
          onChange={(e) => setName(e.target.value)} required />
        <FormField label="Title" name={`${id}-title`} value={title}
          onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Soil Scientist" />
      </div>
      <FormTextarea
        label="Bio"
        name={`${id}-bio`}
        value={bio}
        rows={4}
        onChange={(e) => setBio(e.target.value)}
        placeholder="A few sentences shown on the class page."
      />
      <FormTextarea
        label="Specialties (one per line)"
        name={`${id}-specialties`}
        value={specialties}
        rows={3}
        onChange={(e) => setSpecialties(e.target.value)}
      />
      <PhotoInput id={`${id}-photo`} label="Photo" current={person.photo} onChange={setPhoto} />
      <SaveButton busy={busy}>Save profile</SaveButton>
    </form>
  );
}
