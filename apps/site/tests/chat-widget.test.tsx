import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

/**
 * The support widget (A1 section 8, A3 section 1).
 *
 * It is a keyword script. It said "Online • Typically replies instantly",
 * showed a typing indicator for a random 1–2 seconds to look like someone
 * was writing, and offered nobody to talk to. The owner chose to keep the
 * answers and make it honest (2026-12-07). These pin what "honest" means:
 *
 *  * it says it gives automatic answers, not that someone is online;
 *  * the answer appears at once — there is no one typing;
 *  * it always shows how to reach a person;
 *  * it does not state things the store has not said (products it does not
 *    sell, delivery times, review times, discount thresholds).
 */

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => ({ user: null }) }));

const getStoreConfig = vi.fn();
vi.mock("@kuyash/api/cart", () => ({ getStoreConfig: () => getStoreConfig() }));

// jsdom has no layout, so no scrollIntoView.
Element.prototype.scrollIntoView = vi.fn();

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
  fireEvent.click(screen.getByRole("button", { name: /chat with us/i }));
}

/**
 * Ask, then wait for the reply to that question. Waiting matters: without it,
 * a slow reply leaves the previous message as the "last" one and a negative
 * assertion about the reply passes without ever reading it.
 */
async function ask(question: string) {
  const before = screen.getAllByTestId("bot-message").length;
  fireEvent.change(screen.getByPlaceholderText(/ask us anything/i), {
    target: { value: question },
  });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /send message/i }));
  });
  await waitFor(
    () => expect(screen.getAllByTestId("bot-message")).toHaveLength(before + 1),
    { timeout: 3000 },
  );
}

function lastBotReply(): string {
  const replies = screen.getAllByTestId("bot-message");
  return replies[replies.length - 1]!.textContent ?? "";
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  getStoreConfig.mockResolvedValue(config);
});

describe("the support widget", () => {
  it("names its button by the words it shows (WCAG 2.5.3)", async () => {
    render(<ChatWidget />);
    await act(async () => {});

    // The label was "Open chat" over the visible "Chat with us", so a
    // voice-control user saying what they see could not press it.
    expect(screen.getByRole("button", { name: /^chat with us$/i })).toBeInTheDocument();
  });

  it("is a small round button on a phone, keeping its name (A3 §8)", async () => {
    render(<ChatWidget />);
    await act(async () => {});

    // A 177px pill over the bottom of a 390px screen covered product names
    // and prices. On a phone the words are for screen readers only; from the
    // sm breakpoint up they show again.
    const words = screen.getByText(/^chat with us$/i);
    expect(words).toHaveClass("sr-only", "sm:not-sr-only");
    expect(screen.getByRole("button", { name: /^chat with us$/i })).toHaveClass("h-12", "w-12", "sm:w-auto");
  });

  it("says its answers are automatic, not that someone is online", async () => {
    await open();

    expect(screen.getByText(/automatic answers · not a person/i)).toBeInTheDocument();
    expect(screen.queryByText(/online/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/replies instantly/i)).not.toBeInTheDocument();
  });

  it("answers at once, without pretending to type", async () => {
    vi.useFakeTimers();
    await open();
    fireEvent.change(screen.getByPlaceholderText(/ask us anything/i), {
      target: { value: "hello" },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /send message/i }));
    });

    // No timers advanced: the answer must already be there.
    expect(screen.getAllByTestId("bot-message")).toHaveLength(2);
    expect(screen.queryByTestId("typing-indicator")).not.toBeInTheDocument();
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

  it("hands over to a person when it does not understand", async () => {
    await open();
    await ask("my eggs arrived cracked and I want a refund");

    expect(lastBotReply()).toMatch(/contact/i);
    expect(lastBotReply()).toContain("+234 902 899 1521");
  });

  it("does not name products the shop has not listed", async () => {
    await open();
    await ask("tell me about your products");

    expect(lastBotReply()).not.toMatch(/strawberr|apple|cheese|dairy|brown rice|wheat/i);
  });

  it("does not promise delivery or review times the store has not set", async () => {
    await open();
    await ask("what are your shipping options?");
    expect(lastBotReply()).not.toMatch(/business days|across nigeria/i);

    await ask("how do I apply for wholesale?");
    expect(lastBotReply()).not.toMatch(/two business days|priority support/i);

    await ask("what does it cost?");
    expect(lastBotReply()).not.toMatch(/10\+ units/i);
  });

  it("prints line breaks, not a literal backslash-n", async () => {
    await open();
    await ask("how can I pay?");

    expect(lastBotReply()).not.toContain("\\n");
    expect(lastBotReply()).toMatch(/cash on delivery/i);
  });

  it("does not claim to be available around the clock", async () => {
    await open();
    await ask("what is your phone number?");

    expect(lastBotReply()).not.toMatch(/24\/7/);
  });
});
