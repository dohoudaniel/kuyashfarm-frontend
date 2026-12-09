"use client";

/**
 * FileInput (BF-4, `product-docs/16_FINDINGS_SPEC.md`).
 *
 * A labelled button that opens the file picker and shows the chosen file's
 * name. The native input is visually hidden but stays the control: it keeps
 * the `accept` list, it is what a keyboard focuses (the button shows the
 * focus ring), and `onChange` receives its event, so each screen keeps its
 * own upload code. A field label elsewhere (`<label htmlFor={id}>`) names the
 * input too.
 *
 * `showName={false}` leaves the name out where the screen shows what was
 * chosen itself (thumbnails, an uploaded list) and clears the input after
 * each choice. `ref` reaches the native input (React 19 passes it as a prop).
 *
 *   <FileInput id="cover" buttonLabel="Choose a photograph" accept={PHOTO_ACCEPT}
 *     onChange={(event) => setCover(event.target.files?.[0])} />
 */

import { useId, useState, type ChangeEvent, type Ref } from "react";
import { ImagePlus, Loader2, type LucideIcon } from "lucide-react";

import { buttonClasses } from "./Button";
import { cx } from "./cx";

export interface FileInputProps {
  /** What the button says: "Choose a photograph". */
  buttonLabel: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  /** The native input's id, for a field label elsewhere. Generated when omitted. */
  id?: string;
  name?: string;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  /** Work in flight: a spinner, and the input is disabled. */
  loading?: boolean;
  /** Show the chosen file's name beside the button. Default true. */
  showName?: boolean;
  variant?: "primary" | "secondary";
  icon?: LucideIcon;
  ref?: Ref<HTMLInputElement>;
  className?: string;
}

export function FileInput({
  buttonLabel,
  onChange,
  id: givenId,
  name,
  accept,
  multiple = false,
  disabled = false,
  loading = false,
  showName = true,
  variant = "secondary",
  icon: Icon = ImagePlus,
  ref,
  className,
}: FileInputProps) {
  const generated = useId();
  const id = givenId ?? generated;
  const nameId = `${id}-chosen`;
  const [chosen, setChosen] = useState("");
  const off = disabled || loading;

  return (
    <div className={cx("flex flex-wrap items-center gap-3", className)}>
      <input
        ref={ref}
        id={id}
        name={name}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={off}
        aria-describedby={showName ? nameId : undefined}
        onChange={(event) => {
          setChosen(Array.from(event.target.files ?? [], (file) => file.name).join(", "));
          onChange(event);
        }}
        className="peer sr-only"
      />
      <label
        htmlFor={id}
        className={buttonClasses({
          variant,
          size: "sm",
          className: cx(
            "cursor-pointer peer-focus-visible:ring-2 peer-focus-visible:ring-action peer-focus-visible:ring-offset-2",
            off && "cursor-not-allowed opacity-50",
          ),
        })}
      >
        {loading ? (
          <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
        ) : (
          <Icon aria-hidden className="h-4 w-4" />
        )}
        {buttonLabel}
      </label>
      {showName && (
        <span id={nameId} className="min-w-0 break-all text-small text-body">
          {chosen || "No file chosen"}
        </span>
      )}
    </div>
  );
}
