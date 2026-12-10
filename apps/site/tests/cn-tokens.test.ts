import { describe, expect, it } from "vitest";

import { cn } from "@kuyash/ui/utils";

/**
 * `cn` knows the DS-1 tokens (Phase 7). With tailwind-merge's defaults,
 * `text-caption` (a size) and `text-label` (a colour) read as two colours and
 * the size was dropped, so every `text-[10px]` → `text-caption` swap inside a
 * `cn()` call that also set a colour lost its size.
 */
describe("cn with the design tokens", () => {
  it("keeps a size token next to a colour role", () => {
    expect(cn("text-caption", "text-label")).toBe("text-caption text-label");
    expect(cn("eyebrow text-on-dark-label", "text-h2")).toBe("eyebrow text-on-dark-label text-h2");
  });

  it("still lets a later size or colour win", () => {
    expect(cn("text-caption", "text-small")).toBe("text-small");
    expect(cn("text-xs", "text-caption")).toBe("text-caption");
    expect(cn("text-label", "text-body")).toBe("text-body");
  });

  it("knows the radii, section spacings and content width", () => {
    expect(cn("rounded-lg", "rounded-input")).toBe("rounded-input");
    expect(cn("py-20", "py-section")).toBe("py-section");
    expect(cn("max-w-7xl", "max-w-content")).toBe("max-w-content");
  });
});
