"use client";

/**
 * Labelled textarea with an optional character counter: the pre-Phase 7 API
 * over `Field` and `Textarea` (DS-5). Kept so its callers compile and behave
 * as before.
 */

import type { LucideIcon } from "lucide-react";

import { Field, Textarea } from "./Field";

interface FormTextareaProps {
  label: string;
  name: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  /** Validate when the field is left, not on every keystroke. */
  onBlur?: (e: React.FocusEvent<HTMLTextAreaElement>) => void;
  error?: string;
  placeholder?: string;
  icon?: LucideIcon;
  required?: boolean;
  disabled?: boolean;
  rows?: number;
  maxLength?: number;
  className?: string;
}

export function FormTextarea({
  label,
  name,
  value,
  onChange,
  onBlur,
  error,
  placeholder,
  icon,
  required = false,
  disabled = false,
  rows = 4,
  maxLength,
  className = "",
}: FormTextareaProps) {
  return (
    <Field
      label={label}
      id={name}
      error={error}
      required={required}
      disabled={disabled}
      className={className}
      counter={maxLength ? `${value.length}/${maxLength}` : undefined}
    >
      <Textarea
        name={name}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        icon={icon}
      />
    </Field>
  );
}
