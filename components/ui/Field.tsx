"use client";

/**
 * Field, with Input, Select and Textarea (DS-5).
 *
 * `Field` owns the label, hint, error and required mark; the control inside it
 * picks up its id, `aria-describedby`, `aria-invalid`, `aria-required` and
 * `disabled` from context, so a form cannot forget to wire them.
 *
 *   <Field label="Email" hint="For your receipt." error={errors.email} required>
 *     <Input type="email" name="email" value={email} onChange={…} />
 *   </Field>
 *
 * Required fields get `aria-required`, not the native `required` attribute:
 * the forms validate on blur and on submit themselves, and the browser's own
 * bubble would fire first and in a different voice.
 *
 * `FormField`, `FormSelect` and `FormTextarea` are thin wrappers over these.
 */

import {
  createContext,
  useContext,
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import type { LucideIcon } from "lucide-react";
import { ChevronDown } from "lucide-react";

import { PasswordToggle } from "./PasswordToggle";
import { cx } from "./cx";

interface FieldState {
  id: string;
  describedBy?: string;
  invalid: boolean;
  required: boolean;
  disabled: boolean;
  onDark: boolean;
}

const FieldContext = createContext<FieldState | null>(null);

export interface FieldProps {
  label: ReactNode;
  children: ReactNode;
  /** The control's id. Defaults to a generated one. */
  id?: string;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  /** Colours for ink and dark2 surfaces. */
  onDark?: boolean;
  /** Shown at the end of the message row, e.g. a character count. */
  counter?: ReactNode;
  className?: string;
}

export function Field({
  label,
  children,
  id: givenId,
  hint,
  error,
  required = false,
  disabled = false,
  onDark = false,
  counter,
  className,
}: FieldProps) {
  const generated = useId();
  const id = givenId ?? generated;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;

  return (
    <FieldContext.Provider value={{ id, describedBy, invalid: !!error, required, disabled, onDark }}>
      <div className={className}>
        <label
          htmlFor={id}
          className={cx("mb-2 block text-small font-medium", onDark ? "text-white" : "text-ink")}
        >
          {label} {required && <span className={onDark ? "text-error-on-dark" : "text-error"}>*</span>}
        </label>
        {children}
        {hint && (
          <p id={hintId} className={cx("mt-1 text-caption", onDark ? "text-on-dark-body" : "text-body")}>
            {hint}
          </p>
        )}
        {(error || counter) && (
          <div className="mt-1 flex items-start justify-between gap-3">
            {error ? (
              <p id={errorId} role="alert" className={cx("text-small", onDark ? "text-error-on-dark" : "text-error")}>
                {error}
              </p>
            ) : (
              <span />
            )}
            {counter && (
              <p className={cx("shrink-0 text-caption", onDark ? "text-on-dark-body" : "text-body")}>{counter}</p>
            )}
          </div>
        )}
      </div>
    </FieldContext.Provider>
  );
}

/** The wiring a control inside a Field takes, merged with its own props. */
function useControl(props: { id?: string; disabled?: boolean; "aria-describedby"?: string }) {
  const field = useContext(FieldContext);
  const describedBy = [field?.describedBy, props["aria-describedby"]].filter(Boolean).join(" ") || undefined;
  return {
    id: props.id ?? field?.id,
    disabled: props.disabled ?? field?.disabled,
    "aria-describedby": describedBy,
    "aria-invalid": field?.invalid ?? false,
    "aria-required": field?.required || undefined,
    invalid: field?.invalid ?? false,
    onDark: field?.onDark ?? false,
  };
}

function controlClasses({ invalid, onDark, disabled }: { invalid: boolean; onDark: boolean; disabled?: boolean }) {
  return cx(
    "w-full rounded-input border text-base transition-colors focus:border-transparent focus:outline-none focus:ring-2",
    onDark
      ? "bg-transparent text-white placeholder:text-on-dark-body focus:ring-action-on-dark"
      : "bg-white text-ink placeholder:text-body focus:ring-action",
    invalid
      ? onDark
        ? "border-error-on-dark focus:ring-error-on-dark"
        : "border-error-border focus:ring-error-border"
      : onDark
        ? "border-control-on-dark"
        : "border-control",
    disabled && "cursor-not-allowed opacity-60",
  );
}

function iconClasses(onDark: boolean) {
  return cx("pointer-events-none absolute left-3 h-5 w-5", onDark ? "text-on-dark-body" : "text-body");
}

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  icon?: LucideIcon;
  /** The native input. React 19 passes `ref` to a function component as a prop. */
  ref?: Ref<HTMLInputElement>;
}

/** A text input. Password inputs get a show/hide control automatically. */
export function Input({ icon: Icon, type = "text", className, ref, ...props }: InputProps) {
  const { invalid, onDark, ...wiring } = useControl(props);
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === "password";

  return (
    <div className="relative">
      {Icon && <Icon className={cx(iconClasses(onDark), "top-1/2 -translate-y-1/2")} aria-hidden />}
      <input
        {...props}
        {...wiring}
        ref={ref}
        type={isPassword && revealed ? "text" : type}
        className={cx(
          controlClasses({ invalid, onDark, disabled: wiring.disabled }),
          "min-h-11 py-2.5",
          Icon ? "pl-10" : "pl-4",
          isPassword ? "pr-11" : "pr-4",
          className,
        )}
      />
      {isPassword && <PasswordToggle visible={revealed} onToggle={() => setRevealed((was) => !was)} />}
    </div>
  );
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  icon?: LucideIcon;
  /** The choices. Children are used instead when this is omitted. */
  options?: { value: string; label: string }[];
}

export function Select({ icon: Icon, options, children, className, ...props }: SelectProps) {
  const { invalid, onDark, ...wiring } = useControl(props);

  return (
    <div className="relative">
      {Icon && <Icon className={cx(iconClasses(onDark), "top-1/2 -translate-y-1/2")} aria-hidden />}
      <select
        {...props}
        {...wiring}
        className={cx(
          controlClasses({ invalid, onDark, disabled: wiring.disabled }),
          "min-h-11 appearance-none py-2.5 pr-10",
          !wiring.disabled && "cursor-pointer",
          Icon ? "pl-10" : "pl-4",
          className,
        )}
      >
        {options
          ? options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))
          : children}
      </select>
      <ChevronDown className={cx(iconClasses(onDark), "left-auto right-3 top-1/2 -translate-y-1/2")} aria-hidden />
    </div>
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  icon?: LucideIcon;
}

export function Textarea({ icon: Icon, rows = 4, className, ...props }: TextareaProps) {
  const { invalid, onDark, ...wiring } = useControl(props);

  return (
    <div className="relative">
      {Icon && <Icon className={cx(iconClasses(onDark), "top-3")} aria-hidden />}
      <textarea
        {...props}
        {...wiring}
        rows={rows}
        className={cx(
          controlClasses({ invalid, onDark, disabled: wiring.disabled }),
          "resize-none py-2.5 pr-4",
          Icon ? "pl-10" : "pl-4",
          className,
        )}
      />
    </div>
  );
}
