"use client";

/**
 * A WAI-ARIA tablist with automatic activation, shared by the order history's
 * status tabs and the account sections. In components/ui since BF-4 (it was
 * components/account/Tabs).
 *
 * - One stop in the tab order (roving `tabIndex`): Tab moves past the list,
 *   and the arrow keys move inside it, wrapping at the ends. Home and End go
 *   to the first and last tab.
 * - Moving selects: the focused tab is the selected one, as in the APG
 *   "tabs with automatic activation" pattern.
 * - Each tab controls the one panel, which `tabPanelProps` wires back.
 *
 * Every tab is at least 44 px tall (D-21).
 */

import { useRef, type KeyboardEvent, type ReactNode } from "react";

import { cx } from "./cx";

export interface TabItem<T extends string> {
  id: T;
  label: string;
}

export interface TabsProps<T extends string, I extends TabItem<T>> {
  items: readonly I[];
  value: T;
  onChange: (id: T) => void;
  /** Prefix for the tab and panel ids; unique on the page. */
  idPrefix: string;
  /** The tablist's accessible name. */
  label: string;
  orientation?: "horizontal" | "vertical";
  /** What a tab shows; defaults to its label. */
  renderTab?: (item: I, selected: boolean) => ReactNode;
  className?: string;
  tabClassName?: (selected: boolean) => string;
}

export function tabId(prefix: string, id: string): string {
  return `${prefix}-tab-${id}`;
}

export function panelId(prefix: string): string {
  return `${prefix}-panel`;
}

/** Spread on the element that shows the selected tab's content. */
export function tabPanelProps(prefix: string, selected: string) {
  return { role: "tabpanel", id: panelId(prefix), "aria-labelledby": tabId(prefix, selected), tabIndex: 0 } as const;
}

const PILL_TAB = (selected: boolean) =>
  cx(
    "inline-flex min-h-11 shrink-0 items-center rounded-pill px-4 text-small font-semibold transition-colors duration-200",
    selected ? "bg-action text-white" : "border border-control bg-white text-ink hover:bg-brand-bg",
  );

export function Tabs<T extends string, I extends TabItem<T>>({
  items,
  value,
  onChange,
  idPrefix,
  label,
  orientation = "horizontal",
  renderTab,
  className,
  tabClassName = PILL_TAB,
}: TabsProps<T, I>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function select(index: number) {
    const item = items[(index + items.length) % items.length]!;
    onChange(item.id);
    refs.current[items.indexOf(item)]?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const previous = orientation === "vertical" ? "ArrowUp" : "ArrowLeft";
    const next = orientation === "vertical" ? "ArrowDown" : "ArrowRight";
    let target: number | null = null;
    if (event.key === next) target = index + 1;
    else if (event.key === previous) target = index - 1;
    else if (event.key === "Home") target = 0;
    else if (event.key === "End") target = items.length - 1;
    if (target === null) return;
    event.preventDefault();
    select(target);
  }

  return (
    <div role="tablist" aria-label={label} aria-orientation={orientation} className={className}>
      {items.map((item, index) => {
        const selected = item.id === value;
        return (
          <button
            key={item.id}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="button"
            role="tab"
            id={tabId(idPrefix, item.id)}
            aria-selected={selected}
            aria-controls={panelId(idPrefix)}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={tabClassName(selected)}
          >
            {renderTab ? renderTab(item, selected) : item.label}
          </button>
        );
      })}
    </div>
  );
}
