"use client";

/**
 * A text input with a fixed word on either side, inside the box: "₦ 4,800 a
 * crate", "56 hectares" (spec 23 mockups). Used inside a `Field`, which wires
 * the label to the input; the affixes are hidden from screen readers because
 * the label already says what the number is.
 */

import { Input, type InputProps } from "@kuyash/ui/Field";

interface AffixInputProps extends InputProps {
  prefix?: string;
  suffix?: string;
}

export function AffixInput({ prefix, suffix, className, style, ...props }: AffixInputProps) {
  return (
    <div className="relative">
      {prefix && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center pl-4 text-base text-body"
        >
          {prefix}
        </span>
      )}
      <Input
        {...props}
        className={[prefix ? "pl-9" : "", "tabular-nums", className].filter(Boolean).join(" ")}
        // Room for the suffix, however long the unit is.
        style={suffix ? { paddingInlineEnd: `calc(${suffix.length}ch + 2rem)`, ...style } : style}
      />
      {suffix && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center pr-4 text-small text-body"
        >
          {suffix}
        </span>
      )}
    </div>
  );
}
