import { expect, it } from "vitest";

import { imagesConfig } from "@kuyash/config/next";

/** AVIF first: the same photograph, smaller, where the browser reads it (A4 FSEC-13). */
it("offers AVIF, then WebP", () => {
  expect(imagesConfig().formats).toEqual(["image/avif", "image/webp"]);
});
