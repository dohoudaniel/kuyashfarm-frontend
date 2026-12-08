"use client";

/**
 * A screen's filters (BO-2, `product-docs/14_BACK_OFFICE_SPEC.md`): a search,
 * the screen's own selects as children, and "Clear filters" while any filter
 * is on. Filtering stays the screen's job; this is only the row it sits in.
 */

import type { ReactNode } from "react";
import { useId } from "react";
import { Search, X } from "lucide-react";

import { Input } from "@/components/ui/Field";

export interface FilterBarProps {
  search?: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
  };
  /** Selects and toggles, each with its own label. */
  children?: ReactNode;
  /** Whether any filter differs from its default; shows "Clear filters". */
  active?: boolean;
  onClear?: () => void;
}

export function FilterBar({ search, children, active = false, onClear }: FilterBarProps) {
  const searchId = useId();

  return (
    <div role="search" className="flex flex-wrap items-end gap-3 rounded-card bg-white p-3 shadow-card">
      {search && (
        <div className="min-w-48 flex-1">
          <label htmlFor={searchId} className="sr-only">
            {search.label}
          </label>
          <Input
            id={searchId}
            type="search"
            icon={Search}
            value={search.value}
            placeholder={search.placeholder ?? search.label}
            onChange={(event) => search.onChange(event.target.value)}
          />
        </div>
      )}
      {children}
      {active && onClear && (
        <button
          type="button"
          onClick={onClear}
          className="flex min-h-11 items-center gap-1.5 rounded-input px-3 text-small font-medium text-action hover:bg-canvas"
        >
          <X aria-hidden className="h-4 w-4" />
          Clear filters
        </button>
      )}
    </div>
  );
}
