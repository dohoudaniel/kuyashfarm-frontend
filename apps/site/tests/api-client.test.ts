/**
 * The API client.
 *
 * These test the three things that actually broke in production before, not
 * the happy path:
 *
 *  1. **Trailing slashes.** Django's APPEND_SLASH cannot redirect a request
 *     that carries a body, so a POST to `/auth/login` (no slash) 500s. Every
 *     auth call failed this way until it was found by hand.
 *  2. **Envelope unwrapping.** The server always answers
 *     `{success, message, data, errors}`. Returning the envelope instead of
 *     `data` silently hands components the wrong object.
 *  3. **Single-flight refresh.** Refresh tokens rotate and blacklist on use,
 *     so two concurrent refreshes invalidate each other and sign the user out
 *     at random. This is the bug that is impossible to reproduce by hand.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiClient, ApiError, NetworkError } from "@kuyash/api/client";

function envelope(data: unknown, message = "OK") {
  return {
    ok: true,
    status: 200,
    json: async () => ({ success: true, message, data, errors: [] }),
  } as unknown as Response;
}

function failure(status: number, message: string, errors: unknown[] = []) {
  return {
    ok: false,
    status,
    json: async () => ({ success: false, message, data: null, errors }),
  } as unknown as Response;
}

describe("URL building", () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let client: ApiClient;

  beforeEach(() => {
    fetchMock = vi.fn().mockResolvedValue(envelope({}));
    vi.stubGlobal("fetch", fetchMock);
    client = new ApiClient("http://api.test/api/v1");
  });

  it("appends the trailing slash Django requires", async () => {
    await client.post("/auth/login", { email: "a@b.co" });
    expect(fetchMock.mock.calls[0][0]).toBe("http://api.test/api/v1/auth/login/");
  });

  it("leaves an existing trailing slash alone", async () => {
    await client.get("/auth/me/");
    expect(fetchMock.mock.calls[0][0]).toBe("http://api.test/api/v1/auth/me/");
  });

  it("puts the slash before the query string, not after it", async () => {
    await client.get("/orders/KF-1?email=buyer%40example.com");
    expect(fetchMock.mock.calls[0][0]).toBe(
      "http://api.test/api/v1/orders/KF-1/?email=buyer%40example.com",
    );
  });

  it("sends credentials so the HttpOnly refresh cookie travels", async () => {
    await client.get("/auth/me/");
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ credentials: "include" });
  });
});

describe("response handling", () => {
  let client: ApiClient;

  beforeEach(() => {
    client = new ApiClient("http://api.test/api/v1");
  });

  it("returns data, not the envelope", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(envelope({ id: "7", email: "a@b.co" })));
    await expect(client.get("/auth/me/")).resolves.toEqual({ id: "7", email: "a@b.co" });
  });

  it("raises ApiError carrying the server's message and status", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(failure(400, "Validation failed")));
    await expect(client.post("/auth/register/", {})).rejects.toMatchObject({
      name: "ApiError",
      status: 400,
      message: "Validation failed",
    });
  });

  it("collects per-field errors so forms can render them inline", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        failure(400, "Validation failed", [
          { field: "email", messages: ["Already registered."] },
          { field: "password", messages: ["Too short.", "Too common."] },
        ]),
      ),
    );

    await expect(client.post("/auth/register/", {})).rejects.toSatisfy((error: unknown) => {
      const apiError = error as ApiError;
      expect(apiError.fieldError("email")).toBe("Already registered.");
      expect(apiError.fieldErrors.password).toHaveLength(2);
      return true;
    });
  });

  // An API from before 7 December 2026 sends the fixed message "Validation
  // failed" with the real reason in `errors`. Screens that show `message`
  // then showed nobody anything they could act on.
  it("uses the first field error when the message is the generic one", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        failure(400, "Validation failed", [
          { field: "password", messages: ["That password is not right."] },
        ]),
      ),
    );

    await expect(client.post("/auth/2fa/disable/", {})).rejects.toMatchObject({
      message: "That password is not right.",
      fieldErrors: { password: ["That password is not right."] },
    });
  });

  it("keeps a specific message as the server sent it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        failure(400, "Enter a real city name.", [
          { field: "city", messages: ["Enter a real city name."] },
        ]),
      ),
    );

    await expect(client.post("/checkout/orders/", {})).rejects.toMatchObject({
      message: "Enter a real city name.",
    });
  });

  it("distinguishes an unreachable server from a rejected request", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("failed to fetch")));
    await expect(client.get("/auth/me/")).rejects.toBeInstanceOf(NetworkError);
  });

  it("treats 204 as an empty success rather than unreadable JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 204,
        json: async () => {
          throw new Error("no body");
        },
      } as unknown as Response),
    );
    await expect(client.delete("/auth/addresses/1/")).resolves.toBeUndefined();
  });
});

describe("token refresh", () => {
  /**
   * A refresh is only attempted when the browser holds `kuyash_session`.
   *
   * The client used to try unconditionally, which meant every anonymous page
   * load spent a guaranteed 401 discovering there was nothing to refresh. The
   * server now sets that readable cookie beside the HttpOnly refresh token, so
   * the question is answered locally — and these tests, which are all about
   * what happens *when there is a session*, have to say so.
   */
  beforeEach(() => {
    document.cookie = "kuyash_session=1";
  });

  it("does not attempt a refresh when no session cookie is present", async () => {
    // The saving this whole mechanism exists for: an anonymous visitor must
    // cost zero auth round trips, not one 401 per page load.
    document.cookie = "kuyash_session=; expires=Thu, 01 Jan 1970 00:00:00 GMT";

    const fetchMock = vi.fn().mockResolvedValue(failure(401, "Unauthenticated"));
    vi.stubGlobal("fetch", fetchMock);

    const client = new ApiClient("http://api.test/api/v1");
    await expect(client.get("/auth/me/")).rejects.toBeInstanceOf(ApiError);

    // One call — the original. No /auth/refresh/ behind it.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls.every(([url]) => !String(url).includes("/auth/refresh/"))).toBe(
      true,
    );
  });

  it("replays the original request once after a successful refresh", async () => {
    const fetchMock = vi
      .fn()
      // The original call is rejected: the access token has expired.
      .mockResolvedValueOnce(failure(401, "Token expired"))
      .mockResolvedValueOnce(envelope({ access_token: "fresh-token" }))
      .mockResolvedValueOnce(envelope({ id: "7" }));
    vi.stubGlobal("fetch", fetchMock);

    const client = new ApiClient("http://api.test/api/v1");
    await expect(client.get("/auth/me/")).resolves.toEqual({ id: "7" });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1][0]).toBe("http://api.test/api/v1/auth/refresh/");
    // The replay carries the new token.
    expect(fetchMock.mock.calls[2][1].headers.Authorization).toBe("Bearer fresh-token");
  });

  it.each([
    ["a request", (client: ApiClient) => client.get("/orders/")],
    ["an upload", (client: ApiClient) => client.postForm("/applications/", new FormData())],
    ["a file", (client: ApiClient) => client.getBlob("/applications/1/document/")],
  ])("lets go of the refused answer when it asks again: %s", async (_what, ask) => {
    // Left unread, the browser keeps its connection occupied, and it has six
    // for the API (the driver's page never went idle in the browser tests).
    const answer = (status: number, data: unknown) =>
      new Response(JSON.stringify({ success: status < 400, message: "", data, errors: [] }), { status });
    const refused = answer(401, null);
    const cancelled = vi.spyOn(refused.body!, "cancel");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(refused)
      .mockResolvedValueOnce(answer(200, { access_token: "fresh" }))
      .mockResolvedValueOnce(answer(200, {}));
    vi.stubGlobal("fetch", fetchMock);

    await ask(new ApiClient("http://api.test/api/v1"));

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(cancelled).toHaveBeenCalledOnce();
  });

  it("does not retry forever when the refresh itself fails", async () => {
    const fetchMock = vi.fn().mockResolvedValue(failure(401, "Token expired"));
    vi.stubGlobal("fetch", fetchMock);

    const client = new ApiClient("http://api.test/api/v1");
    const onUnauthenticated = vi.fn();
    client.setUnauthenticatedHandler(onUnauthenticated);

    await expect(client.get("/auth/me/")).rejects.toMatchObject({ status: 401 });
    expect(onUnauthenticated).toHaveBeenCalledOnce();
    // Original + refresh attempt. Not an infinite loop.
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("refreshes once for concurrent 401s, not once per request", async () => {
    // This is the regression that matters: refresh tokens rotate and blacklist
    // on use, so a second concurrent refresh invalidates the first and logs
    // the user out unpredictably.
    let refreshCalls = 0;
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.endsWith("/auth/refresh/")) {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return envelope({ access_token: "fresh-token" });
      }
      // Every first-attempt call 401s; the replay carries a token and succeeds.
      return refreshCalls > 0 ? envelope({ ok: true }) : failure(401, "Token expired");
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = new ApiClient("http://api.test/api/v1");
    await Promise.all([
      client.get("/orders/"),
      client.get("/cart/"),
      client.get("/auth/me/"),
    ]);

    expect(refreshCalls).toBe(1);
  });
});

describe("token refresh across tabs", () => {
  /**
   * Single-flight inside one tab is not enough. The access token lives in
   * memory, so every page load refreshes, and two tabs opened together (two
   * products middle-clicked) refresh at the same moment. The API blacklists a
   * refresh token on first use, so the slower tab presented a burnt token and
   * came up signed out. Reproduced in the browser while writing the Phase 4
   * journey test: one of two tabs signed out in 2 runs of 3.
   *
   * The fix is a lock shared by every tab of the origin (the Web Locks API).
   * The waiting tab then sends the cookie the first tab was just given.
   */
  beforeEach(() => {
    document.cookie = "kuyash_session=1";
  });

  /** A minimal Web Locks stand-in: one holder per name, the rest queue. */
  function sharedLocks() {
    const tails = new Map<string, Promise<unknown>>();
    return {
      request<T>(name: string, callback: () => Promise<T>): Promise<T> {
        const previous = tails.get(name) ?? Promise.resolve();
        const run = previous.then(() => callback(), () => callback());
        tails.set(name, run.catch(() => undefined));
        return run;
      },
    };
  }

  it("never has two tabs' refreshes in flight at once", async () => {
    vi.stubGlobal("navigator", { ...navigator, locks: sharedLocks() });

    let inFlight = 0;
    let overlapped = false;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (url: string) => {
        if (!url.endsWith("/auth/refresh/")) return failure(401, "Token expired");
        inFlight += 1;
        if (inFlight > 1) overlapped = true;
        await new Promise((resolve) => setTimeout(resolve, 10));
        inFlight -= 1;
        return envelope({ access_token: "fresh-token" });
      }),
    );

    const tabA = new ApiClient("http://api.test/api/v1");
    const tabB = new ApiClient("http://api.test/api/v1");
    await Promise.all([tabA.get("/auth/me/").catch(() => null), tabB.get("/auth/me/").catch(() => null)]);

    expect(overlapped).toBe(false);
    expect(tabA.getAccessToken()).toBe("fresh-token");
    expect(tabB.getAccessToken()).toBe("fresh-token");
  });

  it("still refreshes where the browser has no Web Locks", async () => {
    vi.stubGlobal("navigator", { ...navigator, locks: undefined });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (url: string) =>
        url.endsWith("/auth/refresh/") ? envelope({ access_token: "fresh-token" }) : failure(401, "Token expired"),
      ),
    );

    const tab = new ApiClient("http://api.test/api/v1");
    await tab.get("/auth/me/").catch(() => null);
    expect(tab.getAccessToken()).toBe("fresh-token");
  });
});

describe("a server that never answers", () => {
  /**
   * A3 §2: "No timeout or AbortController. On a sleeping backend the user
   * gets an endless spinner." Browser requests had no limit at all. Sixty
   * seconds outlasts a free-tier cold start (Render can take about a minute)
   * and still ends.
   */
  it("gives up after a minute with a message, instead of spinning forever", async () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockImplementation(
          (_url: string, init: RequestInit) =>
            new Promise((_resolve, reject) => {
              init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
            }),
        ),
      );
      const client = new ApiClient("http://api.test/api/v1");
      const pending = client.get("/products/");
      const outcome = expect(pending).rejects.toThrow(/took too long/i);

      await vi.advanceTimersByTimeAsync(59_000);
      await vi.advanceTimersByTimeAsync(2_000);
      await outcome;
      await expect(pending).rejects.toBeInstanceOf(NetworkError);
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not cut off a request that answers in time", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(envelope({ ok: true })));
    const client = new ApiClient("http://api.test/api/v1");
    await expect(client.get("/products/")).resolves.toEqual({ ok: true });
  });
});
