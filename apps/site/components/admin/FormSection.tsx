/**
 * A part of a back-office form (BO-2, `product-docs/14_BACK_OFFICE_SPEC.md`):
 * a heading, one line of help, and its fields, built with `Field`. A
 * fieldset, so a screen reader announces the heading with each field.
 */

import type { ReactNode } from "react";
import { useId } from "react";

import { cx } from "@/components/ui/cx";

export interface FormSectionProps {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function FormSection({ title, description, children, className }: FormSectionProps) {
  const descriptionId = useId();

  return (
    <fieldset
      aria-describedby={description ? descriptionId : undefined}
      className={cx("min-w-0 rounded-card bg-white p-5 shadow-card", className)}
    >
      <legend className="float-left mb-1 w-full text-base font-semibold text-ink">{title}</legend>
      {description && (
        <p id={descriptionId} className="clear-left mb-4 text-small text-body">
          {description}
        </p>
      )}
      <div className="clear-left space-y-4">{children}</div>
    </fieldset>
  );
}
