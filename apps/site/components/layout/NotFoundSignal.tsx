"use client";

/**
 * Tells the header that the page on screen is a 404 (D-28).
 *
 * The header sits in the root layout, above the page, and cannot see whether
 * the page under it rendered or answered "not found". A mistyped address under
 * a real section (`/shop/does-not-exist`) still starts with `/shop`, so the
 * header used to mark Shop as the current section on an error page.
 * `app/not-found.tsx` renders this; while it is mounted, the header marks no
 * section and stays solid.
 *
 * A layout effect, so the header re-renders before the 404 is painted.
 */

import { useLayoutEffect, useSyncExternalStore } from "react";

let mounted = 0;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emit() {
  for (const listener of listeners) listener();
}

/** True while a 404 page is on screen. */
export function useIsNotFound(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => mounted > 0,
    () => false,
  );
}

export function NotFoundSignal() {
  useLayoutEffect(() => {
    mounted += 1;
    emit();
    return () => {
      mounted -= 1;
      emit();
    };
  }, []);
  return null;
}
