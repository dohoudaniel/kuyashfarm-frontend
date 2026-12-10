/**
 * IconButton (BF-4, `product-docs/16_FINDINGS_SPEC.md`).
 *
 * A button whose only content is an icon: edit, delete, close, move up. It
 * has no visible text, so its accessible name is required (`label`), and it
 * keeps the 44 px target however small the icon. `tone="danger"` turns it
 * to the danger tone on hover, for a destructive act. With `href` it is a
 * link; `newTab` opens it in a new tab with `rel="noopener noreferrer"`.
 *
 *   <IconButton icon={Trash2} label={`Delete ${name}`} tone="danger" onClick={…} />
 */

import Link from "next/link";
import type { MouseEvent } from "react";
import type { LucideIcon } from "lucide-react";

import { cx } from "./cx";

export interface IconButtonProps {
  icon: LucideIcon;
  /** The accessible name. Required: an icon alone says nothing to a screen reader. */
  label: string;
  tone?: "neutral" | "danger";
  /** sm draws a 16 px icon, md a 20 px one. The target is 44 px either way. */
  size?: "sm" | "md";
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  type?: "button" | "submit";
  disabled?: boolean;
  title?: string;
  /** For a button that opens a panel: whether it is open. */
  "aria-expanded"?: boolean;
  /** For a toggle, such as a toolbar's Bold: whether it is on. */
  "aria-pressed"?: boolean;
  "aria-keyshortcuts"?: string;
  "aria-controls"?: string;
  /** A toolbar button prevents this so the text keeps its selection. */
  onMouseDown?: (event: MouseEvent<HTMLButtonElement>) => void;
  href?: string;
  newTab?: boolean;
  className?: string;
}

export function iconButtonClasses({
  tone = "neutral",
  className,
}: Pick<IconButtonProps, "tone" | "className"> = {}): string {
  return cx(
    "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-input text-body transition-colors",
    "hover:bg-canvas hover:text-ink disabled:cursor-not-allowed disabled:opacity-50",
    tone === "danger" && "hover:bg-tone-danger-bg hover:text-tone-danger",
    className,
  );
}

export function IconButton({
  icon: Icon,
  label,
  tone = "neutral",
  size = "sm",
  onClick,
  type = "button",
  disabled = false,
  title,
  "aria-expanded": ariaExpanded,
  "aria-pressed": ariaPressed,
  "aria-keyshortcuts": ariaKeyShortcuts,
  "aria-controls": ariaControls,
  onMouseDown,
  href,
  newTab = false,
  className,
}: IconButtonProps) {
  const classes = iconButtonClasses({ tone, className });
  const icon = <Icon aria-hidden className={size === "md" ? "h-5 w-5" : "h-4 w-4"} />;

  if (href) {
    return newTab ? (
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={title} className={classes}>
        {icon}
      </a>
    ) : (
      <Link href={href} aria-label={label} title={title} className={classes}>
        {icon}
      </Link>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={label}
      aria-expanded={ariaExpanded}
      aria-pressed={ariaPressed}
      aria-keyshortcuts={ariaKeyShortcuts}
      aria-controls={ariaControls}
      onMouseDown={onMouseDown}
      className={classes}
    >
      {icon}
    </button>
  );
}
