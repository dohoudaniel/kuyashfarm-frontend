/**
 * A session that could not be checked is not a session that ended
 * (A4 AUTH-4, FE-13, FSEC-5).
 *
 * Any failure while refreshing (a rate limit, a server fault, a dropped
 * connection) used to show the customer as signed out, checkout included, and
 * sent an administrator to the sign-in page. Only the API's 401 means it ended.
 */

import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiClient, NetworkError, apiClient } from "@kuyash/api/client";
import { AuthProvider, useAuth } from "@kuyash/auth/AuthContext";

const USER = { id: "1", email: "ada@example.com", full_name: "Ada", apps: [] };

function answer(status: number, data: unknown = null) {
  return new Response(
    JSON.stringify({ success: status < 400, message: status < 400 ? "OK" : "No", data, errors: [] }),
    { status, headers: { "content-type": "application/json" } },
  );
}

/** An API whose refresh gives each of `results` in turn, then the last for ever. */
function api(results: (number | "dropped")[]) {
  let refreshes = 0;
  let valid = false;
  const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith("/auth/refresh/")) {
      const result = results[Math.min(refreshes, results.length - 1)]!;
      refreshes += 1;
      if (result === "dropped") throw new TypeError("fetch failed");
      if (result === 200) valid = true;
      return answer(result, result === 200 ? { access_token: "fresh" } : null);
    }
    const sent = (init?.headers as Record<string, string>).Authorization;
    if (!valid || sent !== "Bearer fresh") return answer(401);
    return answer(200, url.endsWith("/auth/me/") ? USER : {});
  });
  vi.stubGlobal("fetch", fetchMock);
  return { fetchMock, refreshes: () => refreshes };
}

beforeEach(() => {
  vi.useFakeTimers();
  document.cookie = "kuyash_session=1";
  apiClient.setAccessToken(null);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the client", () => {
  it.each([[429], [503], ["dropped" as const]])("tries again after %s and carries on", async (fault) => {
    api([fault, 200]);
    const client = new ApiClient("http://api.test/api/v1");
    const ended = vi.fn();
    client.setUnauthenticatedHandler(ended);

    const result = client.get("/auth/me/");
    await vi.advanceTimersByTimeAsync(5_000);

    await expect(result).resolves.toMatchObject({ email: "ada@example.com" });
    expect(ended).not.toHaveBeenCalled();
  });

  it.each([[429], [503], ["dropped" as const]])("does not call it signed out when %s goes on", async (fault) => {
    api([fault]);
    const client = new ApiClient("http://api.test/api/v1");
    const ended = vi.fn();
    client.setUnauthenticatedHandler(ended);
    client.setAccessToken("expired");

    const result = client.get("/auth/me/").catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(20_000);
    const error = await result;

    if (fault === "dropped") expect(error).toBeInstanceOf(NetworkError);
    else expect(error).toMatchObject({ status: fault });
    expect(ended).not.toHaveBeenCalled();
    // Kept, so the next request is refused and asks again. Without it the
    // request would go out as a guest's.
    expect(client.getAccessToken()).toBe("expired");
  });

  it("gives up after a few tries rather than hammering a busy API", async () => {
    const { refreshes } = api([503]);
    const client = new ApiClient("http://api.test/api/v1");
    void client.get("/auth/me/").catch(() => undefined);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(refreshes()).toBe(3);
  });

  it("is signed out at once when the API says so", async () => {
    const { refreshes } = api([401]);
    const client = new ApiClient("http://api.test/api/v1");
    const ended = vi.fn();
    client.setUnauthenticatedHandler(ended);
    await expect(client.get("/auth/me/")).rejects.toMatchObject({ status: 401 });
    expect(ended).toHaveBeenCalledOnce();
    expect(refreshes()).toBe(1);
  });
});

/** The back office, whose guard sends signed-out people to the sign-in page. */
const nav = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => nav,
  usePathname: () => "/orders",
}));

function Probe() {
  const { user, isLoading, sessionUnconfirmed, checkSession } = useAuth();
  return (
    <>
      <p data-testid="state">
        {user ? "in" : isLoading ? (sessionUnconfirmed ? "unconfirmed" : "loading") : "out"}
      </p>
      <button onClick={() => void checkSession()}>check</button>
    </>
  );
}

const state = () => screen.getByTestId("state").textContent;

describe("what is shown meanwhile", () => {
  it("keeps an administrator where they are, and says why", async () => {
    nav.replace.mockReset();
    api([503]);
    const { AdminGuard } = await import("@kuyash/backoffice/AdminGuard");
    render(<AuthProvider><AdminGuard>the back office</AdminGuard></AuthProvider>);
    await act(() => vi.advanceTimersByTimeAsync(4_000));

    expect(screen.getByText(/can't check your sign-in right now/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it("tells a customer on an account page, once, and not a signed-in one", async () => {
    const { SessionNotice } = await import("@kuyash/auth/SessionNotice");
    api([503, 503, 503, 200]);
    render(<AuthProvider><SessionNotice /><Probe /></AuthProvider>);
    expect(screen.queryByRole("status")).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(4_000));
    expect(screen.getByRole("status")).toHaveTextContent("You haven't been signed out");
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(screen.queryByRole("status")).toBeNull();
    expect(state()).toBe("in");
  });
});

describe("opening a page", () => {
  it("keeps trying while the session cannot be checked, then signs in", async () => {
    // Three tries for the first look, and the API is back for the next one.
    api([503, 503, 503, 200]);
    render(<AuthProvider><Probe /></AuthProvider>);

    await act(() => vi.advanceTimersByTimeAsync(4_000));
    expect(state()).toBe("unconfirmed");
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(state()).toBe("in");
  });

  it("can be asked to look again now", async () => {
    api([503, 503, 503, 200]);
    render(<AuthProvider><Probe /></AuthProvider>);
    await act(() => vi.advanceTimersByTimeAsync(2_500));
    expect(state()).toBe("unconfirmed");

    await act(async () => {
      screen.getByText("check").click();
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(state()).toBe("in");
  });

  it("settles on signed out when the API says so", async () => {
    api([401]);
    render(<AuthProvider><Probe /></AuthProvider>);
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(state()).toBe("out");
  });

  it("stops looking once the page has gone", async () => {
    const { refreshes } = api([503]);
    const { unmount } = render(<AuthProvider><Probe /></AuthProvider>);
    await act(() => vi.advanceTimersByTimeAsync(3_000));
    unmount();
    const before = refreshes();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(refreshes()).toBe(before);
  });
});
