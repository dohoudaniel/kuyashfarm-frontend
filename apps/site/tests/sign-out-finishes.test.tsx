/**
 * Signing out that did not reach the server (A4 AUTH-19).
 *
 * The page showed signed out while the session cookie stayed, so the next
 * reload signed the person back in, on a shared phone or in a cybercafe too.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@kuyash/api/client";
import { AuthProvider, useAuth } from "@kuyash/auth/AuthContext";

const ADA = { id: "ada", email: "ada@example.com", full_name: "Ada", apps: [] };
const answer = (status: number, data: unknown = null) =>
  new Response(JSON.stringify({ success: status < 400, message: "", data, errors: [] }), { status });

/** `logout` gives each result in turn, then the last for ever. */
function api(logout: (number | "dropped")[]) {
  const asked = { logout: 0, me: 0 };
  vi.stubGlobal("fetch", vi.fn(async (input: string) => {
    const url = String(input);
    if (url.endsWith("/auth/logout/")) {
      const result = logout[Math.min(asked.logout++, logout.length - 1)]!;
      if (result === "dropped") throw new TypeError("fetch failed");
      if (result === 200) document.cookie = "kuyash_session=; max-age=0";
      return answer(result);
    }
    if (url.endsWith("/auth/me/")) asked.me += 1;
    return answer(200, url.endsWith("/auth/me/") ? ADA : { access_token: "t", user_id: "ada" });
  }));
  return asked;
}

function Page() {
  const { user, isLoading, logout } = useAuth();
  return (
    <>
      <p>{isLoading ? "looking" : (user?.full_name ?? "nobody")}</p>
      <button onClick={() => void logout()}>Sign out</button>
    </>
  );
}
const settleDown = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
async function open() {
  render(<AuthProvider><Page /></AuthProvider>);
  await settleDown();
}
const press = async (name: RegExp) => {
  fireEvent.click(screen.getByRole("button", { name }));
  await settleDown();
};

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  document.cookie = "kuyash_session=1";
  apiClient.setAccessToken(null);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("signing out", () => {
  it("says nothing more when it worked", async () => {
    const asked = api([200]);
    await open();
    await press(/^sign out$/i);
    expect(screen.getByText("nobody")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await settleDown(120_000);
    expect(asked.logout).toBe(1);
  });

  it.each([["dropped" as const], [503]])("says it did not finish (%s), and tries again by itself", async (fault) => {
    const asked = api([fault, 200]);
    await open();
    await press(/^sign out$/i);
    expect(screen.getByText("nobody")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/signing out has not finished/i);
    await settleDown(20_000);
    expect(asked.logout).toBe(2);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("can be tried again at once", async () => {
    api(["dropped", 200]);
    await open();
    await press(/^sign out$/i);
    await press(/try again/i);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("is finished by the next page instead of signing the person back in", async () => {
    const asked = api(["dropped", 200]);
    await open();
    await press(/^sign out$/i);
    cleanup();
    asked.me = 0;
    await open();
    expect(screen.getByText("nobody")).toBeInTheDocument();
    expect(asked).toEqual({ logout: 2, me: 0 });
  });

  it("does not sign out somebody who signed in after it", async () => {
    const asked = api(["dropped"]);
    await open();
    await press(/^sign out$/i);
    // Another tab signed in, which clears the note.
    localStorage.clear();
    await settleDown(60_000);
    expect(asked.logout).toBe(1);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
