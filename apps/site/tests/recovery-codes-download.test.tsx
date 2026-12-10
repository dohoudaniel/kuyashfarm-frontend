import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Recovery codes can be downloaded as well as copied (RC-1, owner request,
 * 10 December 2026).
 *
 * They are shown once and stored hashed, so the panel has to make keeping
 * them easy: a text file is harder to lose than the clipboard. The file is
 * made in the browser; the codes never go anywhere else.
 */

const CODES = ["AAAA-BBBB-CCCC-DDDD", "EEEE-FFFF-GGGG-HHHH"];

const auth = {
  getTwoFactorStatus: vi.fn(),
  regenerateRecoveryCodes: vi.fn(),
};

vi.mock("@kuyash/api/auth", () => ({
  beginTwoFactorEnrolment: vi.fn(),
  confirmTwoFactor: vi.fn(),
  disableTwoFactor: vi.fn(),
  getTwoFactorStatus: () => auth.getTwoFactorStatus(),
  regenerateRecoveryCodes: (password: string) => auth.regenerateRecoveryCodes(password),
}));

const { TwoFactorSection } = await import("@/components/account/TwoFactorSection");

let saved: Blob | null = null;
const createObjectURL = vi.fn((blob: Blob) => {
  saved = blob;
  return "blob:recovery";
});
const revokeObjectURL = vi.fn();

beforeEach(() => {
  saved = null;
  auth.getTwoFactorStatus.mockResolvedValue({ enabled: true, recommended: true, recovery_codes_left: 10 });
  auth.regenerateRecoveryCodes.mockResolvedValue({ recovery_codes: CODES });
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function showCodes() {
  render(<TwoFactorSection />);
  const password = await screen.findByLabelText(/confirm your password/i);
  await userEvent.type(password, "secret-for-test");
  await userEvent.click(screen.getByRole("button", { name: "New recovery codes" }));
  await screen.findByText(CODES[0]!);
}

describe("downloading recovery codes", () => {
  it("offers a download beside Copy all", async () => {
    await showCodes();
    expect(screen.getByRole("button", { name: "Copy all" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Download" })).toBeInTheDocument();
  });

  it("saves the codes as a text file named for the farm", async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe("kuyash-recovery-codes.txt");
      expect(this.href).toBe("blob:recovery");
    });
    await showCodes();
    fireEvent.click(screen.getByRole("button", { name: "Download" }));

    expect(click).toHaveBeenCalledOnce();
    expect(saved).not.toBeNull();
    expect(saved!.type).toMatch(/^text\/plain/);
    const text = await saved!.text();
    for (const code of CODES) expect(text).toContain(code);
    expect(text).toMatch(/each code works once/i);
    await waitFor(() => expect(revokeObjectURL).toHaveBeenCalledWith("blob:recovery"));
  });
});
