"use client";

/**
 * Load a list at once when the screen opens, then wait for typing to stop.
 *
 * Six list screens debounced every load by 300 ms, the first one included,
 * so the screen waited for nothing before asking for its first page. The
 * debounce is for the search box: a request per keystroke on a paginated
 * endpoint. The first load has no keystrokes to wait for.
 *
 * `load` is the screen's own useCallback, whose dependencies are the search
 * and filters, so a change of them is a new `load` and a new, debounced load.
 *
 * The first-load flag is cleared when the load runs, not when the effect
 * does: React runs effects twice in development, and the second run must
 * still be the first load.
 */

import { useEffect, useRef } from "react";

/** How long typing must stop before a search is sent. */
export const SEARCH_DEBOUNCE_MS = 300;

export function useSearchLoad(load: () => unknown) {
  const first = useRef(true);
  useEffect(() => {
    const timer = setTimeout(
      () => {
        first.current = false;
        void load();
      },
      first.current ? 0 : SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [load]);
}
