"use client";

/**
 * Labelled select: the pre-Phase 7 API over `Field` and `Select` (DS-5).
 * Kept so its callers compile and behave as before.
 */

import type { LucideIcon } from "lucide-react";

import { Field, Select } from "./Field";

interface FormSelectProps {
  label: string;
  name: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  /** Validate when the field is left, not on every keystroke. */
  onBlur?: (e: React.FocusEvent<HTMLSelectElement>) => void;
  options: { value: string; label: string }[];
  error?: string;
  icon?: LucideIcon;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}

export function FormSelect({
  label,
  name,
  value,
  onChange,
  onBlur,
  options,
  error,
  icon,
  required = false,
  disabled = false,
  className = "",
}: FormSelectProps) {
  return (
    <Field label={label} id={name} error={error} required={required} disabled={disabled} className={className}>
      <Select name={name} value={value} onChange={onChange} onBlur={onBlur} options={options} icon={icon} />
    </Field>
  );
}
