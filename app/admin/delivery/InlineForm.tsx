"use client";

/**
 * A short form revealed in place by the button that asks the question (BO-3).
 *
 * It replaces the browser `prompt()` calls on delivery, applications and
 * /driver. Focus moves into the first field when it opens; Cancel or Escape
 * closes it and focus goes back to the button that opened it. Checking the
 * answer stays the caller's job, so a required answer stays required and an
 * empty or cancelled one sends nothing, as before.
 *
 * It lives here because `components/admin` belongs to BO-2; it should move
 * there when a fourth screen needs it.
 */

import { useEffect, useRef, type ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";

export interface InlineFormProps {
  /** The form's accessible name: the question it asks. */
  label: string;
  /** What the submit button does: "Load order", never "OK". */
  submitLabel: string;
  onSubmit: () => void;
  onCancel: () => void;
  children: ReactNode;
  busy?: boolean;
  destructive?: boolean;
  /** Larger buttons, for /driver. */
  large?: boolean;
  className?: string;
}

export function InlineForm({
  label,
  submitLabel,
  onSubmit,
  onCancel,
  children,
  busy = false,
  destructive = false,
  large = false,
  className,
}: InlineFormProps) {
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    // The opener has focus at this point: it was just pressed.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    formRef.current?.querySelector<HTMLElement>("input, textarea, select")?.focus();
    return () => {
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  return (
    <form
      ref={formRef}
      aria-label={label}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) onSubmit();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !busy) {
          event.preventDefault();
          event.stopPropagation();
          onCancel();
        }
      }}
      className={cx("space-y-4 rounded-card bg-white p-4 shadow-card", className)}
    >
      {children}
      <div className={cx("flex flex-wrap gap-2", large && "flex-col-reverse sm:flex-row")}>
        <Button
          type="submit"
          variant={destructive ? "destructive" : "primary"}
          size={large ? "lg" : "sm"}
          loading={busy}
          className={large ? "flex-1" : undefined}
        >
          {submitLabel}
        </Button>
        <Button
          variant="secondary"
          size={large ? "lg" : "sm"}
          onClick={onCancel}
          disabled={busy}
          className={large ? "flex-1" : undefined}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
