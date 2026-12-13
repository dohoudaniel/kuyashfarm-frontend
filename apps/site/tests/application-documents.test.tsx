import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * Supporting documents, after an application is submitted.
 *
 * `POST /applications/{id}/documents/` answers with the whole application
 * (openapi: ApplicationSerializer), not with the one document. The panel
 * treated the answer as a document, so `document_type` was undefined, the row
 * never showed the file and kept offering "Upload" — found in local testing on
 * 7 December 2026, where the same certificate could be sent again and again.
 */

const api = { uploadDocument: vi.fn() };

vi.mock("@kuyash/api/applications", async (original) => ({
  ...(await original<typeof import("@kuyash/api/applications")>()),
  uploadDocument: (...a: unknown[]) => api.uploadDocument(...a),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/become-wholesaler",
}));

const { SubmittedPanel } = await import("@/components/applications/ApplicationForm");

const APPLICATION = {
  id: "77298f1d-c580-4aba-8bcf-ae2d14c693ff",
  application_type: "WHOLESALE",
  status: "PENDING",
  business_name: "Tester Foods Ltd",
  contact_email: "tester.one@example.com",
  documents: [],
} as unknown as import("@kuyash/api/applications").Application;

describe("Supporting documents", () => {
  beforeEach(() => {
    api.uploadDocument.mockReset().mockResolvedValue({
      ...APPLICATION,
      documents: [
        {
          id: "d1",
          document_type: "CAC_CERTIFICATE",
          original_filename: "cac-test.pdf",
          uploaded_at: "2026-12-07T17:33:49Z",
        },
      ],
    });
  });

  it("shows an uploaded file in its row and stops offering to upload it again", async () => {
    const { container } = render(<SubmittedPanel application={APPLICATION} onDone={() => {}} />);

    const cacInput = container.querySelectorAll<HTMLInputElement>('input[type="file"]')[0];
    await userEvent.upload(cacInput, new File(["%PDF-1.4"], "cac-test.pdf", { type: "application/pdf" }));

    expect(await screen.findByText("cac-test.pdf")).toBeInTheDocument();
    const row = screen.getByText("CAC certificate").parentElement as HTMLElement;
    expect(row).not.toHaveTextContent("Upload");
    expect(container.querySelectorAll('input[type="file"]')).toHaveLength(3);
  });
});

describe("Application received", () => {
  // The panel replaces a long form. On a phone the page stayed scrolled where
  // the submit button was, and showed the footer (step 7, VR-4).
  it("takes focus when it appears, so it is on screen and announced", () => {
    render(<SubmittedPanel application={APPLICATION} onDone={() => {}} />);
    expect(screen.getByRole("heading", { name: "Application received" })).toHaveFocus();
  });
});

describe("Supporting documents from the keyboard (P8-D-3)", () => {
  // The file inputs were `display: none` inside their label, so Tab skipped
  // all four, each was named just "Upload", and a refused file's message was
  // a plain div nobody heard (Phase 8 audit, 11 December 2026).
  it("reaches every document with Tab, each named for its document", async () => {
    render(<SubmittedPanel application={APPLICATION} onDone={() => {}} />);
    const user = userEvent.setup();
    const reached: string[] = [];
    for (let step = 0; step < 4; step++) {
      await user.tab();
      const focused = document.activeElement as HTMLElement;
      expect(focused).toHaveAttribute("type", "file");
      reached.push(focused.getAttribute("aria-label") ?? "");
    }
    expect(reached).toEqual([
      "Upload CAC certificate",
      "Upload Tax clearance",
      "Upload Utility bill",
      "Upload Other supporting document",
    ]);
    for (const input of document.querySelectorAll('input[type="file"]')) {
      expect(input).not.toHaveClass("hidden");
    }
  });

  it("announces a refused file", async () => {
    const { ApiError } = await import("@kuyash/api/client");
    api.uploadDocument.mockReset().mockRejectedValue(
      new ApiError("That file is not a PDF or an image.", 400),
    );
    render(<SubmittedPanel application={APPLICATION} onDone={() => {}} />);
    await userEvent.upload(
      screen.getByLabelText("Upload CAC certificate"),
      new File(["hello"], "fake.pdf", { type: "application/pdf" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("That file is not a PDF or an image.");
  });
});
