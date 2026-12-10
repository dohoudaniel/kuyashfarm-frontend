import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError } from "@kuyash/api/client";

/**
 * The blog sidebar's newsletter box (A1 section 8).
 *
 * It waited 600ms against no endpoint and then said "You're subscribed!",
 * while the academy's box on the next page already used the real endpoint.
 * These pin the same two claims `newsletter.test.tsx` pins for that box: the
 * address really is sent, and the copy says "check your email", because the
 * list is double opt-in.
 */

const subscribe = vi.fn();
vi.mock("@kuyash/api/newsletter", () => ({
  subscribe: (...args: unknown[]) => subscribe(...args),
}));

const motionTags = new Map<string, (props: Record<string, unknown>) => unknown>();
vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: unknown }) => children,
  motion: new Proxy(
    {},
    {
      get: (_target, tag: string) => {
        if (!motionTags.has(tag)) {
          motionTags.set(tag, (props: Record<string, unknown>) => props.children);
        }
        return motionTags.get(tag);
      },
    },
  ),
}));

const { BlogClient } = await import("@/app/blog/BlogClient");

const post = {
  id: "1",
  title: "Raising broilers through the harmattan",
  slug: "raising-broilers",
  excerpt: "Cold, dry nights change everything about brooding.",
  body: "First paragraph.",
  category: "POULTRY",
  category_label: "Poultry farming",
  cover_image: "/images/stock/placeholder.webp",
  author_name: "Ejiro",
  author_role: "Head of Poultry",
  read_minutes: 6,
  is_featured: true,
  is_popular: false,
  published_at: "2026-08-18T09:00:00Z",
};

async function submit(address: string) {
  render(<BlogClient posts={[post] as never} live />);
  await userEvent.type(screen.getByPlaceholderText(/your email address/i), address);
  await userEvent.click(screen.getByRole("button", { name: /^subscribe$/i }));
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("the blog newsletter box", () => {
  it("sends the address to the newsletter endpoint, tagged with its source", async () => {
    subscribe.mockResolvedValue(null);
    await submit("ada@example.com");

    await waitFor(() => expect(subscribe).toHaveBeenCalledWith("ada@example.com", "blog"));
  });

  it("says to check your email, not that you are subscribed", async () => {
    subscribe.mockResolvedValue(null);
    await submit("ada@example.com");

    expect(await screen.findByText(/check your email/i)).toBeInTheDocument();
    expect(screen.queryByText(/you're subscribed/i)).not.toBeInTheDocument();
  });

  it("shows the server's refusal instead of a success", async () => {
    subscribe.mockRejectedValue(new ApiError("Too many requests.", 429));
    await submit("ada@example.com");

    expect(await screen.findByText(/too many requests/i)).toBeInTheDocument();
    expect(screen.queryByText(/check your email/i)).not.toBeInTheDocument();
  });

  it("refuses a malformed address without calling the API", async () => {
    await submit("not-an-email");

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(subscribe).not.toHaveBeenCalled();
  });
});
