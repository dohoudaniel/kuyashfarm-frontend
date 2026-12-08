"use client";

/**
 * Whether a modal dialog is open anywhere in the document (D-17).
 *
 * The signal is the markup every modal here already has for screen readers:
 * an element with `role="dialog"` and `aria-modal="true"` (the cart drawer,
 * `ConfirmDialog`, the back office's dialogs). Watching the document for it
 * means a new modal hides the chat launcher without having to register
 * itself anywhere.
 */

import { useSyncExternalStore } from "react";

const MODAL = '[role="dialog"][aria-modal="true"]';

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["role", "aria-modal"],
  });
  return () => observer.disconnect();
}

function modalOpen(): boolean {
  return document.querySelector(MODAL) !== null;
}

export function useModalOpen(): boolean {
  return useSyncExternalStore(subscribe, modalOpen, () => false);
}
