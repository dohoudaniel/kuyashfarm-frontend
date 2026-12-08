"use client";

/**
 * Labelled text input: the pre-Phase 7 API over `Field` and `Input` (DS-5).
 *
 * Kept so its callers compile and behave as before: the input's id is
 * `name`, the error's id is `<name>-error`, and password fields get the
 * show/hide control. New code uses `Field` and `Input` directly.
 */

import type { LucideIcon } from "lucide-react";

import { Field, Input } from "./Field";

interface FormFieldProps {
  label: string;
  name: string;
  type?: "text" | "email" | "tel" | "number" | "password";
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  /** Validate when the field is left, rather than on every keystroke. */
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
  error?: string;
  placeholder?: string;
  icon?: LucideIcon;
  required?: boolean;
  disabled?: boolean;
  autoComplete?: string;
  className?: string;
}

export function FormField({
  label,
  name,
  type = "text",
  value,
  onChange,
  onBlur,
  error,
  placeholder,
  icon,
  required = false,
  disabled = false,
  autoComplete,
  className = "",
}: FormFieldProps) {
  return (
    <Field label={label} id={name} error={error} required={required} disabled={disabled} className={className}>
      <Input
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        placeholder={placeholder}
        icon={icon}
        autoComplete={autoComplete}
      />
    </Field>
  );
}
