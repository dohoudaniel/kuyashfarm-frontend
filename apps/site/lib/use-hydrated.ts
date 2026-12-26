import { useSyncExternalStore } from "react";

const noSubscribe = () => () => {};

/** False on the server and during hydration, true after. */
export function useHydrated(): boolean {
  return useSyncExternalStore(noSubscribe, () => true, () => false);
}
