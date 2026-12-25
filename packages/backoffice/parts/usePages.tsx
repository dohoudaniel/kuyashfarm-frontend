"use client";

/**
 * A list the API answers 20 rows at a time (A4 UX-4).
 *
 * `load` starts again from the first page: a new search, a filter, Refresh.
 * `<ShowMore>` adds the next page under the rows shown, and says how many
 * there are in all, so nobody takes the first page for the whole list.
 */

import { useCallback, useRef, useState } from "react";

import { ApiError } from "@kuyash/api/client";
import type { Paginated } from "@kuyash/api/types";
import { Button } from "@kuyash/ui/Button";

export function usePages<Row extends { id: string }>(
  /** The screen's own useCallback, whose dependencies are its search and filters. */
  fetchPage: (page: number) => Promise<Paginated<Row>>,
  /** Said when the request fails with nothing better to say. */
  failure: string,
) {
  const [rows, setRows] = useState<Row[]>([]);
  const [last, setLast] = useState({ page: 1, count: 0, next: false });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  // Only the newest request's answer counts: a slow next page of the search
  // before must not land under this one's rows.
  const newest = useRef(0);

  const ask = useCallback(
    async (page: number) => {
      const mine = (newest.current += 1);
      setLoading(page === 1);
      setLoadingMore(page > 1);
      try {
        const found = await fetchPage(page);
        if (mine !== newest.current) return;
        setRows((shown) => {
          if (page === 1) return found.results;
          // A row added meanwhile pushes one already shown onto this page.
          const known = new Set(shown.map((row) => row.id));
          return [...shown, ...found.results.filter((row) => !known.has(row.id))];
        });
        setLast({ page, count: found.count, next: Boolean(found.next) });
        setError("");
      } catch (caught) {
        if (mine !== newest.current) return;
        setError(caught instanceof ApiError ? caught.message : failure);
      }
      setLoading(false);
      setLoadingMore(false);
    },
    [fetchPage, failure],
  );

  const load = useCallback(() => ask(1), [ask]);

  /** Put a changed row in its place, without losing the pages shown. */
  const replace = useCallback((id: string, changed: Partial<Row>) => {
    setRows((shown) => shown.map((row) => (row.id === id ? { ...row, ...changed } : row)));
  }, []);

  return {
    rows,
    loading,
    error,
    setError,
    load,
    replace,
    more: { shown: rows.length, count: last.count, next: last.next, loading: loadingMore, onMore: () => void ask(last.page + 1) },
  };
}

export function ShowMore({ shown, count, next, loading, onMore }: ReturnType<typeof usePages>["more"]) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <p className="text-caption text-body" aria-live="polite">
        {shown} of {count} shown.
      </p>
      {next && (
        <Button variant="secondary" size="sm" disabled={loading} onClick={onMore}>
          {loading ? "Loading…" : "Show more"}
        </Button>
      )}
    </div>
  );
}
