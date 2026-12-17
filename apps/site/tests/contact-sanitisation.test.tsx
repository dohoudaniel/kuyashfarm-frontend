import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/**
 * The contact form refuses blank-after-trim answers before sending (owner
 * request, 17 December). The fields are `required`, but a browser counts
 * "   " as an answer, so spaces alone used to reach the server.
 */

const api = { getContactFormToken: vi.fn(), sendContactMessage: vi.fn() };
vi.mock("@kuyash/api/contact", () => ({
  getContactFormToken: (...a: unknown[]) => api.getContactFormToken(...a),
  sendContactMessage: (...a: unknown[]) => api.sendContactMessage(...a),
}));

const ContactPage = (await import("@/app/contact/page")).default;

beforeEach(() => {
  vi.clearAllMocks();
  api.getContactFormToken.mockResolvedValue("signed-token");
  api.sendContactMessage.mockResolvedValue(null);
});

async function fill({ name = "Ada Obi", email = "ada@example.com", message = "Can a school group visit in March?" } = {}) {
  render(<ContactPage />);
  await waitFor(() => expect(api.getContactFormToken).toHaveBeenCalled());
  await userEvent.type(screen.getByLabelText(/full name/i), name);
  await userEvent.type(screen.getByLabelText(/email address/i), email);
  await userEvent.selectOptions(screen.getByLabelText(/subject/i), "Farm Visits");
  await userEvent.type(screen.getByLabelText(/^message/i), message);
  await userEvent.click(screen.getByRole("button", { name: /send message/i }));
}

describe("contact form cleaning", () => {
  it("refuses a name of spaces", async () => {
    await fill({ name: "    " });

    expect(await screen.findByRole("alert")).toHaveTextContent("Enter your name.");
    expect(api.sendContactMessage).not.toHaveBeenCalled();
  });

  it("refuses a message of spaces", async () => {
    await fill({ message: "             " });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Write a message of at least 10 characters.",
    );
    expect(api.sendContactMessage).not.toHaveBeenCalled();
  });

  it("never sends an email of spaces", async () => {
    // An email input strips surrounding spaces itself, so "   " is empty and
    // the browser's own required check stops the form.
    await fill({ email: "   " });

    expect(api.sendContactMessage).not.toHaveBeenCalled();
  });

  it("sends trimmed text when the answers are real", async () => {
    await fill({ name: "  Ada Obi  ", message: "  Can a school group visit in March?  " });

    await waitFor(() =>
      expect(api.sendContactMessage).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Ada Obi", message: "Can a school group visit in March?" }),
      ),
    );
  });
});
