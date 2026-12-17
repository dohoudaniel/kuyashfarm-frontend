import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

/**
 * Following a verification link.
 *
 * The page used to POST the token, show "Email verified", and leave the
 * visitor anonymous — the navbar still said "Sign in", and the only evidence
 * anything had happened was a sentence on a page they were about to close.
 * Nothing arrived by email either.
 *
 * The server now returns a session with the first successful use of a link, so
 * these pin the two claims that replaced that:
 *
 *  * the page adopts the session it is handed, rather than reporting success
 *    and discarding it;
 *  * a link that issues no session (already spent) must not tell anybody they
 *    are signed in — sending them to a page that bounces them straight back is
 *    worse than saying nothing.
 */

const completeEmailVerification = vi.fn();
let user: { is_email_verified: boolean } | null = null;

vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({ completeEmailVerification, user }),
}));

const searchParams = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useSearchParams: () => searchParams,
}));

import VerifyEmailClient from "@/app/verify-email/VerifyEmailClient";

beforeEach(() => {
  vi.clearAllMocks();
  searchParams.set("uid", "abc");
  searchParams.set("token", "tok");
  searchParams.delete("next");
  user = null;
});

describe("the verification landing page", () => {
  it("passes the link straight through to the auth context", async () => {
    completeEmailVerification.mockResolvedValue(true);

    render(<VerifyEmailClient />);

    await waitFor(() => expect(completeEmailVerification).toHaveBeenCalledWith("abc", "tok"));
  });

  it("reports the session when the link signed the visitor in", async () => {
    completeEmailVerification.mockResolvedValue(true);

    render(<VerifyEmailClient />);

    expect(await screen.findByText(/you're all set/i)).toBeInTheDocument();
    expect(screen.getByText(/you are signed in/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /start shopping/i })).toHaveAttribute(
      "href",
      "/shop",
    );
  });

  it("does not claim a session when the link issued none", async () => {
    completeEmailVerification.mockResolvedValue(false);

    render(<VerifyEmailClient />);

    expect(await screen.findByText(/email verified/i)).toBeInTheDocument();
    expect(screen.queryByText(/you are signed in/i)).not.toBeInTheDocument();
    // Sent to sign in, not to a page that would bounce them back.
    expect(screen.getByRole("link", { name: /sign in/i })).toHaveAttribute("href", "/login");
  });

  it("verifies once, not twice, under React's double-invoked effects", async () => {
    completeEmailVerification.mockResolvedValue(true);

    const { rerender } = render(<VerifyEmailClient />);
    rerender(<VerifyEmailClient />);

    await waitFor(() => expect(completeEmailVerification).toHaveBeenCalledTimes(1));
  });

  it("shows the failure without pretending anything was verified", async () => {
    completeEmailVerification.mockRejectedValue(new Error("nope"));

    render(<VerifyEmailClient />);

    expect(await screen.findByText(/link didn't work/i)).toBeInTheDocument();
    expect(screen.queryByText(/you're all set/i)).not.toBeInTheDocument();
  });
});

describe("carrying on where you were (NV-6)", () => {
  it("continues to the page the link carries, once signed in", async () => {
    completeEmailVerification.mockResolvedValue(true);
    searchParams.set("next", "/become-distributor");

    render(<VerifyEmailClient />);

    expect(await screen.findByText(/you're all set/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^continue$/i })).toHaveAttribute(
      "href",
      "/become-distributor",
    );
    expect(screen.queryByRole("link", { name: /start shopping/i })).not.toBeInTheDocument();
  });

  it("sends a spent link's visitor to sign in, which returns them there", async () => {
    completeEmailVerification.mockResolvedValue(false);
    searchParams.set("next", "/become-distributor");

    render(<VerifyEmailClient />);

    expect(await screen.findByText(/email verified/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /sign in/i })).toHaveAttribute(
      "href",
      "/login?next=%2Fbecome-distributor",
    );
  });

  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "/"])(
    "ignores the next %j",
    async (next) => {
      completeEmailVerification.mockResolvedValue(true);
      searchParams.set("next", next);

      render(<VerifyEmailClient />);

      expect(await screen.findByRole("link", { name: /start shopping/i })).toHaveAttribute(
        "href",
        "/shop",
      );
      expect(screen.queryByRole("link", { name: /^continue$/i })).not.toBeInTheDocument();
    },
  );

  it("never leaves the page by itself", async () => {
    completeEmailVerification.mockResolvedValue(true);
    searchParams.set("next", "/become-distributor");

    render(<VerifyEmailClient />);

    expect(await screen.findByText(/you're all set/i)).toBeInTheDocument();
    expect(window.location.pathname).not.toBe("/become-distributor");
  });
});

// "Start shopping" leads a signed-in customer to the market inside the
// customer area, `/shop`, not the public `/categories` (owner, 17 December
// 2026: signing in must land in the new pages). Was "/categories".
describe("a spent link for someone already confirmed (P8-B-2)", () => {
  // Asking for the link twice and opening the newer one first verifies the
  // address and signs the person in; the older link then fails. Telling a
  // verified, signed-in person to "request a new link" sends them looking for
  // a problem they do not have.
  it("says the address is confirmed, not that the link failed", async () => {
    user = { is_email_verified: true };
    completeEmailVerification.mockRejectedValue(new Error("This link is invalid or has expired."));

    render(<VerifyEmailClient />);

    expect(await screen.findByText(/already confirmed/i)).toBeInTheDocument();
    expect(screen.queryByText(/link didn't work/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /request a new link/i })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /start shopping/i })).toHaveAttribute("href", "/shop");
  });

  it("continues to the page the link carries", async () => {
    user = { is_email_verified: true };
    completeEmailVerification.mockRejectedValue(new Error("nope"));
    searchParams.set("next", "/become-distributor");

    render(<VerifyEmailClient />);

    expect(await screen.findByRole("link", { name: /^continue$/i })).toHaveAttribute(
      "href",
      "/become-distributor",
    );
  });

  it("still offers a new link to a signed-in person who is not confirmed", async () => {
    user = { is_email_verified: false };
    completeEmailVerification.mockRejectedValue(new Error("nope"));

    render(<VerifyEmailClient />);

    expect(await screen.findByText(/link didn't work/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /request a new link/i })).toBeInTheDocument();
  });
});
