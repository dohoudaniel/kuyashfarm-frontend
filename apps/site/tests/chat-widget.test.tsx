import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

/**
 * The help panel (A4 UX-10; owner, 25 December 2026).
 *
 * It was a keyword script that answered typed questions, and answered the
 * wrong one: "Do you have chicken?" got a greeting, because "chicken"
 * contains "hi". Now the common questions are there to open and read. What
 * was pinned of the script still holds: it pretends to be nobody, always
 * shows how to reach a person, and says only what the store has said.
 */

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => ({ user: null }) }));

const getStoreConfig = vi.fn();
vi.mock("@kuyash/api/cart", () => ({ getStoreConfig: () => getStoreConfig() }));

const { ChatWidget } = await import("@/components/chat/ChatWidget");

const config = {
  free_shipping_threshold: "80000.00",
  cod_enabled: true,
  support_email: "support@kuyashfarm.com",
  support_phone: "+234 902 899 1521",
  opening_hours: "Mon–Sat, 8am–5pm",
  address: "Nasarawa State",
};

async function open() {
  render(<ChatWidget />);
  await act(async () => {}); // let the config promise settle
  fireEvent.click(screen.getByRole("button", { name: "Help" }));
}

/** What a question opens to. */
function answerTo(question: string): string {
  return screen.getByText(question).closest("details")!.textContent ?? "";
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  getStoreConfig.mockResolvedValue(config);
});

describe("the help panel", () => {
  it("names its button by the words it shows (WCAG 2.5.3)", async () => {
    render(<ChatWidget />);
    await act(async () => {});

    // The label was "Open chat" over the visible "Chat with us", so a
    // voice-control user saying what they see could not press it.
    expect(screen.getByRole("button", { name: "Help" })).toBeInTheDocument();
  });

  it("is a small round button on a phone, keeping its name (A3 §8)", async () => {
    render(<ChatWidget />);
    await act(async () => {});

    // A 177px pill over the bottom of a 390px screen covered product names
    // and prices. On a phone the words are for screen readers only; from the
    // sm breakpoint up they show again.
    const words = screen.getByText("Help");
    expect(words).toHaveClass("sr-only", "sm:not-sr-only");
    expect(screen.getByRole("button", { name: "Help" })).toHaveClass("h-12", "w-12", "sm:w-auto");
  });

  it("offers questions to open, with nothing to type and nobody claimed online", async () => {
    await open();

    const panel = screen.getByRole("dialog", { name: "How can we help?" });
    expect(panel).toHaveFocus();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(panel).not.toHaveTextContent(/online|replies instantly|24\/7/i);
    expect(panel.querySelectorAll("summary")).toHaveLength(6);
  });

  it("always shows how to reach a person", async () => {
    await open();

    const contact = screen.getByRole("link", { name: /contact a person|talk to a person|contact us/i });
    expect(contact).toHaveAttribute("href", "/contact");
    expect(screen.getByRole("link", { name: /\+234 902 899 1521/ })).toHaveAttribute(
      "href",
      "tel:+2349028991521",
    );
  });

  it("sends a wrong, late or refunded order to a person", async () => {
    await open();
    expect(answerTo("Something is wrong with my order")).toMatch(/money back.*order number.*person/i);
  });

  it("states only what the store has set", async () => {
    await open();
    expect(answerTo("What does delivery cost?")).toContain("₦80,000");
    expect(answerTo("How can I pay?")).toMatch(/cash when your order is delivered/i);
    // Never a product list, a delivery time or a review time of its own.
    expect(screen.getByRole("dialog")).not.toHaveTextContent(
      /strawberr|apple|cheese|dairy|brown rice|business days|across nigeria|priority support|10\+ units/i,
    );
  });

  it("says who may pay cash, and up to what (A4 BIZ-5)", async () => {
    getStoreConfig.mockResolvedValue({ ...config, cod_max_order: "50000.00" });
    await open();
    expect(answerTo("How can I pay?")).toContain("signed in, on orders up to ₦50,000.00");
  });

  it("invents nothing when the store settings do not load", async () => {
    getStoreConfig.mockRejectedValue(new Error("down"));
    await open();
    expect(answerTo("What does delivery cost?")).not.toContain("₦");
    expect(answerTo("How can I pay?")).not.toMatch(/cash/i);
    expect(screen.getByRole("link", { name: "Contact us" })).toBeInTheDocument();
  });

  it("closes on Escape and on following a link, and gives focus back", async () => {
    await open();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Help" })).toHaveFocus();

    fireEvent.click(screen.getByRole("button", { name: "Help" }));
    fireEvent.click(screen.getByRole("link", { name: "Contact us" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
