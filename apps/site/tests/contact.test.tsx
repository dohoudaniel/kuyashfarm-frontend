import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

  it("says what is wrong beside each box, and goes to the first (A4 UX-23)", async () => {
    render(<ContactPage />);
    await userEvent.type(screen.getByLabelText(/full name/i), "  ");
    await userEvent.type(screen.getByLabelText(/email address/i), "ada@example.com");
    await userEvent.selectOptions(screen.getByLabelText(/subject/i), "Farm Visits");
    await userEvent.type(screen.getByLabelText(/^message/i), "Hi");
    await userEvent.click(screen.getByRole("button", { name: /send message/i }));

    expect(screen.getByLabelText(/full name/i)).toHaveAccessibleDescription("Enter your name.");
    expect(screen.getByLabelText(/full name/i)).toHaveFocus();
    expect(screen.getByLabelText(/^message/i)).toHaveAccessibleDescription("Write a message of at least 10 characters.");
    expect(screen.getByLabelText(/email address/i)).not.toHaveAttribute("aria-invalid", "true");

    await userEvent.type(screen.getByLabelText(/full name/i), "Ada Obi");
    expect(screen.getByLabelText(/full name/i)).toHaveAccessibleDescription("");
  });

  it("puts the server's refusal beside the box it is about (A4 UX-23)", async () => {
    api.sendContactMessage.mockRejectedValue(
      new ApiError("Validation failed", 400, { topic: ["Choose a topic from the list."] }),
    );
    render(<ContactPage />);
    await fill();
    await userEvent.click(screen.getByRole("button", { name: /send message/i }));
    await waitFor(() => expect(screen.getByLabelText(/subject/i)).toHaveAccessibleDescription("Choose a topic from the list."));
  });

  it("keeps the honeypot away from people and screen readers", () => {
    const { container } = render(<ContactPage />);
    const trap = container.querySelector('input[name="website"]');

    expect(trap).not.toBeNull();
    expect(trap!.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(trap!.getAttribute("tabindex")).toBe("-1");
  });
});

describe("a problem with an order (A4 UX-8)", () => {
  const at = (search: string) => window.history.replaceState(null, "", `/contact${search}`);
  afterEach(() => at(""));

  it("starts the message with the order it was opened from", async () => {
    at("?order=KF-20261216-00010");
    render(<ContactPage />);
    expect(await screen.findByDisplayValue(/^Order KF-20261216-00010:/)).toBe(screen.getByLabelText(/^message/i));
    expect(screen.getByLabelText(/subject/i)).toHaveValue("Other");
  });

  it("does not send the order number alone as a message", async () => {
    at("?order=KF-20261216-00010");
    render(<ContactPage />);
    await screen.findByDisplayValue(/^Order KF/);
    await userEvent.type(screen.getByLabelText(/full name/i), "Ada Obi");
    await userEvent.type(screen.getByLabelText(/email address/i), "ada@example.com");
    await userEvent.click(screen.getByRole("button", { name: /send message/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Say what you need help with.");
    expect(api.sendContactMessage).not.toHaveBeenCalled();
  });

  it.each(["", "?order=", "?order=Call%20this%20number%20to%20claim%20a%20prize", "?order=KF-1%0Ahello"])(
    "puts nothing else from the address into the form (%s)",
    async (search) => {
      at(search);
      render(<ContactPage />);
      await waitFor(() => expect(api.getContactFormToken).toHaveBeenCalled());
      expect(screen.getByLabelText(/^message/i)).toHaveValue("");
    },
  );
});
