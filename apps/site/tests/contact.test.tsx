import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";

/**
 * F2: the contact form sends. DESIGN's version waited 1.5 s and said "sent"
 * without sending anything; Phase 0 disabled it until the endpoint existed.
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

async function fill() {
  await userEvent.type(screen.getByLabelText(/full name/i), "Ada Obi");
  await userEvent.type(screen.getByLabelText(/email address/i), "ada@example.com");
  await userEvent.selectOptions(screen.getByLabelText(/subject/i), "Farm Visits");
  await userEvent.type(screen.getByLabelText(/^message/i), "Can a school group visit in March?");
}

describe("the contact page", () => {
  it("sends the message with the form token and an empty honeypot", async () => {
    render(<ContactPage />);
    await waitFor(() => expect(api.getContactFormToken).toHaveBeenCalled());
    await fill();

    await userEvent.click(screen.getByRole("button", { name: /send message/i }));

    await waitFor(() =>
      expect(api.sendContactMessage).toHaveBeenCalledWith({
        name: "Ada Obi",
        email: "ada@example.com",
        topic: "Farm Visits",
        message: "Can a school group visit in March?",
        website: "",
        form_token: "signed-token",
      }),
    );
    expect(await screen.findByText(/message sent/i)).toBeInTheDocument();
  });

  it("says so when the server refuses, and does not claim it was sent", async () => {
    api.sendContactMessage.mockRejectedValue(
      new ApiError("Validation failed", 400, {
        form_token: ["That was very quick. Please wait a moment and send it again."],
      }),
    );
    render(<ContactPage />);
    await fill();

    await userEvent.click(screen.getByRole("button", { name: /send message/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/very quick/i);
    expect(screen.queryByText(/message sent/i)).toBeNull();
    // A fresh token for the retry.
    expect(api.getContactFormToken).toHaveBeenCalledTimes(2);
  });

  it("keeps the honeypot away from people and screen readers", () => {
    const { container } = render(<ContactPage />);
    const trap = container.querySelector('input[name="website"]');

    expect(trap).not.toBeNull();
    expect(trap!.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(trap!.getAttribute("tabindex")).toBe("-1");
  });
});
