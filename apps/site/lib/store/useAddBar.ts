/**
 * Whether the phone's pinned "Add" bar is on screen (`StickyAddBar`). The chat
 * button moves up while it is, instead of covering the button (A4 UX-2).
 */

import { create } from "zustand";

interface AddBarState {
  shown: boolean;
  setShown: (shown: boolean) => void;
}

export const useAddBar = create<AddBarState>((set) => ({
  shown: false,
  setShown: (shown) => set({ shown }),
}));
