import type { PhotoPlace } from "../types";

/**
 * Sign in and create an account. One photograph for both pages: they share
 * their frame (`AuthShell`), so they share the picture beside the form.
 */
export const SIGN_IN_PLACES: PhotoPlace[] = [
  {
    key: "sign-in.photo",
    page: "Sign in and create account",
    label: "Photograph beside the form (a short band above it on phones)",
    src: "/images/stock/farmers-in-field.webp",
    alt: "A farmer bending to tend young crops, with palm trees and hills behind",
  },
];
