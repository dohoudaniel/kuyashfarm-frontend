import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Avatar } from "@/components/account/Avatar";
import { AcceptTermsField } from "@/components/ui/AcceptTermsField";

/**
 * Findings of the step 7 probe (VR-7) on shared parts: text under 12 px and
 * targets under 44 px.
 */

describe("an avatar's initials", () => {
  it("are never under 12 px, even on the header's small avatar", () => {
    render(<Avatar name="Chidi Nwosu" size={28} />);
    expect(parseFloat(screen.getByText("CN").closest("span[style]")!.getAttribute("style")!.match(/font-size:\s*([\d.]+)px/)![1]!)).toBeGreaterThanOrEqual(12);
  });
});

describe("the terms checkbox", () => {
  it("is reached through a label at least 44 px tall, on the tokens", () => {
    render(<AcceptTermsField checked={false} onChange={vi.fn()} />);
    const box = screen.getByRole("checkbox") as HTMLInputElement;
    const label = box.labels![0]!;
    expect(label).toHaveClass("min-h-11");
    expect(label.className).not.toMatch(/gray-|text-primary/);
  });
});
