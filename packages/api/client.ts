/**
 * HTTP client for the Kuyash Farms API.
 *
 * Rewritten because the previous version could never have worked. It called
 * `/auth/login` while the API serves `/auth/login/`, and Django cannot redirect
 * a POST to add a slash without discarding the body — so every authenticated
 * request returned 500. It also read `data.accessToken` while the server sends
 * `access_token`, so the token was always `undefined`.
 *
 * Three deliberate choices:
 *
 * 1. **The access token lives in memory, not localStorage.** localStorage is
 *    readable by any script on the origin, so an XSS could previously steal a
 *    token that outlives the page. Now the only long-lived credential is the
 *    refresh token, which sits in an HttpOnly cookie JavaScript cannot read.
 *    The cost is one `/auth/refresh/` round-trip on page load; the benefit is
 *    that a stolen token dies with the tab.
 *
 * 2. **Refreshes are single-flight.** Ten parallel requests hitting 401 at once
 *    trigger one refresh, not ten. Without this, concurrent refreshes race and
 *    rotation blacklists the winner's token — signing the user out at random.
 *
 * 3. **Trailing slashes are enforced.** A missing slash is a 500, not a 404, so
 *    it is easy to misdiagnose. The client normalises rather than trusting
 *    every call site to remember.
 */

import { cleanFormData, cleanRequestBody } from "./clean";
import type { ApiEnvelope } from "./types";

/**
 * Where the API lives.
 *
 * There is deliberately no production fallback. A silent default to localhost
 * means a misconfigured deployment builds and boots happily, then fails on the
 * first request in front of a customer — with a browser console error nobody
 * is watching. Failing at build time instead turns a silent outage into a
 * loud, obvious misconfiguration.
 *
 * Development keeps the convenience default, because there the localhost guess
 * is almost always right and the cost of being wrong is a page refresh.
 */
function resolveApiBaseUrl(): string {
  const configured = process.env.API_URL?.trim();

  if (configured) {
    /**
     * `0.0.0.0` is a *bind* address, never a destination.
     *
     * It means "listen on every interface" to a server — `make run` uses it for
     * exactly that reason — and it is a natural thing to copy into here after
     * reading it in the backend's startup banner. But no client can connect to
     * it: it is not routable, and a browser given it simply fails.
     *
     * Caught explicitly because the symptom is so misleading. The Content
     * Security Policy is built from this same value at build time, so the
     * browser blocks the request at the CSP layer first and reports
     * "Refused to connect ... violates the document's Content Security Policy"
     * — which reads as a policy bug, sends you into next.config.ts, and says
     * nothing about the address being unusable. Better to refuse it here, by
     * name, with the fix in the message.
     */
    try {
      if (new URL(configured).hostname === "0.0.0.0") {
        throw new Error(
          "API_URL is set to 0.0.0.0, which is a bind address and " +
            "cannot be connected to. Use the address the browser should reach " +
            "the API on — http://localhost:8000/api/v1, or this machine's IP " +
            "(`hostname -I`) when the browser is on another host, as under WSL. " +
            "The server may still *bind* 0.0.0.0; that is a separate setting.",
        );
      }
    } catch (error) {
      // Rethrow our own diagnosis; a malformed URL falls through to the
      // existing behaviour rather than being reported as this problem.
      if (error instanceof Error && error.message.includes("bind address")) throw error;
    }

    return configured;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "API_URL is not set. It must be defined at build time — " +
        "next.config.ts builds it into the bundle, so setting it only at runtime " +
        "has no effect.",
    );
  }

  return "http://localhost:8000/api/v1";
}

const API_BASE_URL = resolveApiBaseUrl();

/**
 * The guest cart session id, read directly rather than imported.
 *
 * `lib/api/cart.ts` owns this value and imports *this* module, so importing it
 * back would be a cycle. Reading the key is a two-line duplication; the cycle
 * would be a runtime failure that only shows in a production build.
 */
const CART_SESSION_KEY = "kuyash_cart_session";

function cartSessionId(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(CART_SESSION_KEY) ?? "";
  } catch {
    // Private browsing or storage disabled. Falls back to IP keying, which is
    // the behaviour this replaces rather than a regression.
    return "";
  }
}

/** A request that reached the server and came back with an error envelope. */
/**
 * Response header carrying the unread-notification count.
 *
 * Must be listed in the API's `CORS_EXPOSE_HEADERS` or the browser hides it
 * from JavaScript on any cross-origin deployment — the server sends it, curl
 * sees it, and only the real frontend does not.
 */
const UNREAD_HEADER = "X-Unread-Notifications";

export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors: Record<string, string[]>;
  /** A stable code the API attaches to some errors, e.g. `email_not_verified`. */
  readonly code?: string;

  constructor(
    message: string,
    status: number,
    fieldErrors: Record<string, string[]> = {},
    code?: string,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.code = code;
  }

  /** First message for a field, for rendering next to an input. */
  fieldError(field: string): string | undefined {
    return this.fieldErrors[field]?.[0];
  }
}

/** The request never reached the server. Worth distinguishing when retrying. */
export class NetworkError extends Error {
  constructor(message = "Could not reach the server. Check your connection.") {
    super(message);
    this.name = "NetworkError";
  }
}

/**
 * The API could not say: a rate limit, a fault at its end, or no connection.
 * Trying again may work, and it is no reason to call somebody signed out.
 */
export function isPassingFailure(error: unknown): boolean {
  if (error instanceof NetworkError) return true;
  return error instanceof ApiError && (error.status === 429 || error.status >= 500);
}

/** Pauses between tries at refreshing a session: three tries in all. */
const REFRESH_PAUSES_MS = [500, 1_500];

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

type Json = Record<string, unknown> | unknown[] | null;

/** How long a JSON request may wait for the server's answer. */
const REQUEST_TIMEOUT_MS = 60_000;

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: Json;
  /** Extra headers, e.g. Idempotency-Key. */
  headers?: Record<string, string>;
  /** Skip the 401-refresh-retry. Used by the refresh call itself. */
  skipRefresh?: boolean;
}

const REFRESH_LOCK = "kuyash-auth-refresh";

/**
 * Run `work` while holding a lock shared by every tab of this origin.
 *
 * Each tab keeps its access token in memory, so each page load refreshes;
 * two tabs opened together used to refresh at the same moment, and the slower
 * one presented a token the API had just blacklisted and came up signed out.
 * Under the lock the second tab waits, then sends the cookie the first one
 * was given. Browsers without Web Locks (and the test DOM) run it directly.
 */
async function acrossTabs<T>(work: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  return locks?.request ? await locks.request(REFRESH_LOCK, work) : await work();
}

/**
 * Drop an answer nobody will read. Left unread, the browser keeps its
 * connection to the API occupied, and it allows only six of them.
 */
function letGo(response: Response): void {
  void response.body?.cancel().catch(() => {});
}

// Exported so tests can construct an isolated instance; application code
// should use the `apiClient` singleton below, never a second client.
export class ApiClient {
  private baseUrl: string;
  private accessToken: string | null = null;
  private refreshInFlight: Promise<boolean> | null = null;
  private onUnauthenticated: (() => void) | null = null;
  /** Who this page is showing, so a refresh cannot turn it into somebody else. */
  private sessionUser: string | null = null;
  private onOtherUser: (() => void) | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
  }

  setAccessToken(token: string | null): void {
    this.accessToken = token;
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  /**
   * Called with the unread-notification count whenever a response carries one.
   * Set by the notification bell; a plain callback rather than a store import
   * because `lib/api` must not depend on React.
   */
  onUnreadCount?: (count: number) => void;

  /** Lets AuthContext clear its state when a refresh finally fails. */
  setUnauthenticatedHandler(handler: (() => void) | null): void {
    this.onUnauthenticated = handler;
  }

  /** Whose page this is; null while nobody is signed in. */
  setSessionUser(id: string | null): void {
    this.sessionUser = id;
  }

  /** Called when this browser's session turns out to be another person's. */
  setOtherUserHandler(handler: (() => void) | null): void {
    this.onOtherUser = handler;
  }

  /**
   * Django serves every route with a trailing slash. Without one a POST hits
   * APPEND_SLASH, which cannot redirect a body-carrying request and 500s.
   */
  private buildUrl(path: string): string {
    const [pathname, query] = path.split("?");
    const normalised = pathname.endsWith("/") ? pathname : `${pathname}/`;
    return `${this.baseUrl}${normalised}${query ? `?${query}` : ""}`;
  }

  private async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const { method = "GET", body, headers = {}, skipRefresh = false } = options;

    const requestHeaders: Record<string, string> = { ...headers };

    /**
     * Identify this browser on every request, not just cart ones.
     *
     * The API gives each guest basket its own allowance (`GuestBasketThrottle`),
     * read from `X-Cart-Session`, under a higher ceiling for the whole address;
     * without the header a guest is counted by address alone. Only `lib/api/cart.ts` was sending it, so browsing the shop —
     * products, categories, a product page — was rate-limited **per IP**.
     *
     * That is fine on a laptop and wrong for this market. Nigerian mobile
     * carriers put very large numbers of subscribers behind a handful of public
     * addresses (CGNAT), and one page view costs several requests. At any real
     * concurrency the 60/min anonymous bucket is exhausted by strangers sharing
     * a carrier, and genuine customers get 429s that look like the site being
     * broken rather than like a policy.
     *
     * The id already exists in localStorage and is an opaque random handle —
     * no identity, nothing to leak — so sending it everywhere costs nothing and
     * gives each browser its own bucket, which is what the server-side throttle
     * was built to use.
     *
     * Never overrides an explicit header: `cart.ts` still passes its own, and a
     * caller that sets one deliberately keeps it.
     */
    if (!requestHeaders["X-Cart-Session"]) {
      const session = cartSessionId();
      if (session) requestHeaders["X-Cart-Session"] = session;
    }
    if (body !== undefined) requestHeaders["Content-Type"] = "application/json";
    if (this.accessToken) requestHeaders["Authorization"] = `Bearer ${this.accessToken}`;

    // A request that never answers used to spin forever (A3 §2). A minute
    // outlasts a free-tier cold start and still ends. Uploads (`postForm`)
    // are left without a limit: a large file on a slow line takes time.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetch(this.buildUrl(path), {
        method,
        headers: requestHeaders,
        // Trimmed, emails cleaned, passwords untouched (clean.ts).
        body: body === undefined ? undefined : JSON.stringify(cleanRequestBody(body)),
        // Sends the HttpOnly refresh cookie. Required for /auth/refresh/.
        credentials: "include",
        signal: controller.signal,
      });
    } catch {
      throw controller.signal.aborted
        ? new NetworkError("The server took too long to answer. Please try again.")
        : new NetworkError();
    } finally {
      clearTimeout(timer);
    }

    this.readUnreadCount(response);

    if (response.status === 401 && !skipRefresh) {
      const refreshed = await this.refreshAccessToken();
      if (refreshed) {
        letGo(response);
        return this.request<T>(path, { ...options, skipRefresh: true });
      }
      this.endSession();
    }

    return this.unwrap<T>(response);
  }

  /**
   * Pick the unread-notification count off any authenticated response.
   *
   * The bell used to poll for this every thirty seconds. At 5,000 concurrent
   * users that is 167 requests a second against a backend that serves 8 at a
   * time — about 40% of total capacity spent on a number that is almost always
   * zero. It now rides along on requests the app already makes, so the badge
   * costs nothing and updates as the user navigates, which is when they look
   * at it anyway.
   *
   * Absent header means "no news", not "zero": an anonymous response never
   * carries one, and neither does a response the middleware could not compute.
   * Overwriting the count with 0 in those cases would blank a badge that is
   * legitimately lit.
   */
  private readUnreadCount(response: Response): void {
    // Guarded rather than assumed. This method's entire contract is that it is
    // free and invisible — it must never be the reason a request fails. A
    // response without readable headers simply carries no news.
    const raw = response.headers?.get?.(UNREAD_HEADER);
    if (raw === null || raw === undefined) return;

    const value = Number.parseInt(raw, 10);
    if (Number.isNaN(value) || value < 0) return;

    this.onUnreadCount?.(value);
  }

  private async unwrap<T>(response: Response): Promise<T> {
    if (response.status === 204) return undefined as T;

    let envelope: ApiEnvelope<T>;
    try {
      envelope = (await response.json()) as ApiEnvelope<T>;
    } catch {
      throw new ApiError(
        response.ok
          ? "The server returned an unreadable response."
          : `Request failed (${response.status}).`,
        response.status,
      );
    }

    if (!response.ok || envelope.success === false) {
      const fieldErrors = collectFieldErrors(envelope);
      throw new ApiError(
        readableMessage(envelope.message, fieldErrors) || `Request failed (${response.status}).`,
        response.status,
        fieldErrors,
        errorCode(envelope),
      );
    }

    return envelope.data;
  }

  /**
   * Exchange the refresh cookie for a new access token.
   *
   * Single-flight: concurrent callers await the same promise. Rotation
   * blacklists a refresh token on use, so two simultaneous refreshes would
   * invalidate each other and sign the user out unpredictably. That holds
   * across tabs too, so the request itself runs under a lock every tab
   * shares (see `acrossTabs`).
   *
   * False means the API said the session is over. When it could not say, this
   * tries again and then throws what went wrong, and the old token is kept:
   * without it the next request would go out as a guest's (A4 AUTH-4).
   *
   * Also false when the session is now another person's, who signed in in
   * another tab: this page's request must not go out as theirs (A4 AUTH-18).
   */
  private refreshAccessToken(): Promise<boolean> {
    if (this.refreshInFlight) return this.refreshInFlight;

    // Nothing to exchange. The server sets a readable `kuyash_session` cookie
    // beside the HttpOnly refresh cookie precisely so this can be known
    // without asking; its absence means an attempt would be a guaranteed 401.
    // Skipping it is the difference between an anonymous page load costing two
    // round trips and costing none.
    if (!hasSessionHint()) {
      this.accessToken = null;
      return Promise.resolve(false);
    }

    this.refreshInFlight = (async () => {
      try {
        for (let attempt = 0; ; attempt += 1) {
          try {
            const data = await acrossTabs(() =>
              this.request<{ access_token: string; user_id?: string }>("/auth/refresh/", {
                method: "POST",
                skipRefresh: true,
              }),
            );
            if (this.sessionUser && data.user_id && data.user_id !== this.sessionUser) {
              this.onOtherUser?.();
              return false;
            }
            this.accessToken = data.access_token;
            return true;
          } catch (error) {
            if (!isPassingFailure(error)) return false;
            const wait = REFRESH_PAUSES_MS[attempt];
            if (wait === undefined) throw error;
            await pause(wait);
          }
        }
      } finally {
        // Cleared on the next tick so every awaiting caller sees the same
        // result before a fresh refresh can begin.
        setTimeout(() => {
          this.refreshInFlight = null;
        }, 0);
      }
    })();

    return this.refreshInFlight;
  }

  /**
   * Turn the refresh cookie into a token before asking who somebody is, on a
   * page that has just opened: without one that request is a certain 401
   * (A4 FE-19). A session that has ended fails here as it would have there.
   */
  async resume(): Promise<void> {
    if (this.accessToken || !hasSessionHint()) return;
    if (await this.refreshAccessToken()) return;
    this.endSession();
    throw new ApiError("Please sign in again.", 401);
  }

  private endSession(): void {
    this.accessToken = null;
    this.onUnauthenticated?.();
  }

  get<T>(path: string, options?: Omit<RequestOptions, "method" | "body">): Promise<T> {
    return this.request<T>(path, { ...options, method: "GET" });
  }

  post<T>(path: string, body?: Json, options?: Omit<RequestOptions, "method" | "body">): Promise<T> {
    return this.request<T>(path, { ...options, method: "POST", body });
  }

  patch<T>(
    path: string,
    body?: Json,
    options?: Omit<RequestOptions, "method" | "body">,
  ): Promise<T> {
    return this.request<T>(path, { ...options, method: "PATCH", body });
  }

  put<T>(path: string, body?: Json, options?: Omit<RequestOptions, "method" | "body">): Promise<T> {
    return this.request<T>(path, { ...options, method: "PUT", body });
  }

  delete<T>(path: string, options?: Omit<RequestOptions, "method" | "body">): Promise<T> {
    return this.request<T>(path, { ...options, method: "DELETE" });
  }

  /**
   * Send a file upload.
   *
   * Kept apart from `post` because multipart cannot go through the JSON path:
   * `JSON.stringify(formData)` yields `{}`, and setting `Content-Type`
   * ourselves omits the boundary the browser generates, so the server sees an
   * unparseable body. It still refreshes on 401 like every other call.
   *
   * The method is a parameter because not every upload is a POST. Adding one
   * photograph to a product gallery appends to a collection; setting a profile
   * photograph replaces the one thing there is, which is a PUT — and PUT is
   * what makes a retry after a dropped connection safe rather than a second
   * copy of the file.
   */
  async sendForm<T>(
    path: string,
    body: FormData,
    { method = "POST", retrying = false }: { method?: "POST" | "PUT" | "PATCH"; retrying?: boolean } = {},
  ): Promise<T> {
    const headers: Record<string, string> = {};
    if (this.accessToken) headers["Authorization"] = `Bearer ${this.accessToken}`;

    let response: Response;
    try {
      response = await fetch(this.buildUrl(path), {
        method,
        headers,
        body: cleanFormData(body),
        credentials: "include",
      });
    } catch {
      throw new NetworkError();
    }

    if (response.status === 401 && !retrying) {
      if (await this.refreshAccessToken()) {
        letGo(response);
        return this.sendForm<T>(path, body, { method, retrying: true });
      }
      this.endSession();
    }

    return this.unwrap<T>(response);
  }

  /**
   * Fetch a file as a Blob, with the session's token.
   *
   * A plain link cannot carry the bearer token, which lives in memory, so a
   * private file (an applicant's documents) is fetched here and handed to
   * the browser to save. Refreshes on 401 like every other call; a refusal
   * comes back as the usual JSON envelope and is thrown as an ApiError.
   */
  async getBlob(path: string, retrying = false): Promise<Blob> {
    const headers: Record<string, string> = {};
    if (this.accessToken) headers["Authorization"] = `Bearer ${this.accessToken}`;

    let response: Response;
    try {
      response = await fetch(this.buildUrl(path), { headers, credentials: "include" });
    } catch {
      throw new NetworkError();
    }

    if (response.status === 401 && !retrying) {
      if (await this.refreshAccessToken()) {
        letGo(response);
        return this.getBlob(path, true);
      }
      this.endSession();
    }
    if (!response.ok) return this.unwrap<never>(response);
    return response.blob();
  }

  /** The common case. */
  postForm<T>(path: string, body: FormData): Promise<T> {
    return this.sendForm<T>(path, body, { method: "POST" });
  }

  /** A partial update that carries a file, e.g. a category's photograph. */
  patchForm<T>(path: string, body: FormData): Promise<T> {
    return this.sendForm<T>(path, body, { method: "PATCH" });
  }
}

function collectFieldErrors(envelope: ApiEnvelope<unknown>): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const entry of envelope.errors ?? []) {
    if (typeof entry?.field !== "string") continue;
    if (Array.isArray(entry.messages)) {
      result[entry.field] = entry.messages.map(String);
    } else if (entry.messages && typeof entry.messages === "object") {
      // One part of the address, say: under its own name, which is what its
      // box on the page is called (A4 FE-20).
      for (const [part, messages] of Object.entries(entry.messages as Record<string, unknown>)) {
        if (Array.isArray(messages)) result[part] ??= messages.map(String);
      }
    }
  }
  return result;
}

/**
 * The message a person should read.
 *
 * An API from before 7 December 2026 answers every field error with the fixed
 * message "Validation failed" and the reason in `errors`. Screens that show
 * `message` then showed nothing anyone could act on, so the first field error
 * stands in for it. The current API puts the reason in `message` itself.
 */
function readableMessage(
  message: string | undefined,
  fieldErrors: Record<string, string[]>,
): string | undefined {
  if (message && message !== "Validation failed") return message;
  const first = Object.values(fieldErrors).find((messages) => messages.length > 0)?.[0];
  return first ?? message;
}

/** The first stable error code in the envelope, if the API sent one. */
function errorCode(envelope: ApiEnvelope<unknown>): string | undefined {
  for (const entry of envelope.errors ?? []) {
    if (typeof entry?.code === "string") return entry.code;
  }
  return undefined;
}

export const apiClient = new ApiClient(API_BASE_URL);

/**
 * Headers for a public read. On the site's server this adds
 * `X-Site-Server-Token` (P8-A-1): every visitor's render comes from the same
 * server address, so without it the API counts them all as one anonymous
 * visitor and rate-limits the site's own pages. The token puts the renders in
 * their own, larger bucket. The variable has no NEXT_PUBLIC_ prefix, so it is
 * never in browser code; in a browser it is undefined and nothing is added.
 */
function publicHeaders(): Record<string, string> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const token = process.env.SITE_SERVER_TOKEN?.trim();
  if (token) headers["X-Site-Server-Token"] = token;
  return headers;
}

/**
 * Fetch public data from a Server Component.
 *
 * Deliberately separate from `apiClient`: that singleton holds a token in
 * module scope, and on the server module scope is shared across every
 * concurrent request. Using it for user data would leak one visitor's session
 * into another visitor's page. This helper sends no credentials and is for
 * public data only.
 *
 * ── `offlineFallback` means "this page can render without me" ───────────────
 *
 * Supplying one is the caller declaring that missing data is a degraded page
 * rather than a broken one — a shop with no products still has a header, a
 * footer, an About page and a way to get in touch.
 *
 * It used to cover only the case where `fetch` itself threw, and only when
 * `NEXT_PRERENDER_OFFLINE` was set. That distinction turned out to be the
 * wrong one. A Render free-tier service that has spun down does not refuse the
 * connection — it answers **404** from the platform edge, which is a perfectly
 * successful HTTP exchange. So the fallback never fired, `/categories` threw,
 * and `Export encountered an error ... exiting the build` took down the entire
 * deployment. Every page failed to ship because one page's data was missing,
 * including the pages that need no data at all.
 *
 * Now any failure to obtain the data uses the fallback: a connection error, a
 * non-2xx response, or a body that is not the envelope we expect. The three
 * are the same event from the page's point of view.
 *
 * **What this deliberately does not do** is hide a failure. It is logged on the
 * server, and `apiReachable()` lets the layout tell the visitor plainly that
 * live data is unavailable rather than presenting an empty shop as though the
 * farm had nothing to sell.
 *
 * **At runtime the last good answer comes first** (A4 FSEC-1). Pages are rebuilt
 * every minute, and an empty fallback counted as a good page, so a short API
 * failure replaced the shop with "Nothing is in stock right now". Next keeps
 * every answer it has cached, however old, so that is what a failed call uses;
 * the fallback is for when there has never been one, as in a build with the
 * API down. A 404 for one product is an answer, not a failure.
 *
 * Detail fetches — one product, one class, one article — supply no fallback on
 * purpose. There is no meaningful degraded version of "this specific thing",
 * and Next's `not-found` handling is the right answer there.
 */
export async function fetchPublic<T>(
  path: string,
  init?: { revalidate?: number; tags?: string[]; offlineFallback?: T; timeoutMs?: number },
): Promise<T> {
  const base = API_BASE_URL.replace(/\/$/, "");
  const [pathname, query] = path.split("?");
  const normalised = pathname.endsWith("/") ? pathname : `${pathname}/`;
  const url = `${base}${normalised}${query ? `?${query}` : ""}`;
  const canDegrade = Boolean(init && "offlineFallback" in init);

  const degrade = (reason: string): T => {
    // `console.warn`, not silence. This runs on the server, so it lands in the
    // platform log where somebody can see that a page went out incomplete.
    console.warn(`[api] ${url} unavailable (${reason}) — rendering without it.`);
    return init!.offlineFallback as T;
  };

  const lastGood = async (reason: string): Promise<{ data: T } | null> => {
    try {
      const stored = await fetch(url, {
        headers: publicHeaders(),
        // Any age will do. Already aborted, so with nothing stored this ends
        // here instead of asking the failing API a second time.
        next: { revalidate: false, tags: init?.tags },
        signal: AbortSignal.abort(),
      });
      if (!stored.ok) return null;
      const { data } = (await stored.json()) as ApiEnvelope<T>;
      console.warn(`[api] ${url} unavailable (${reason}) — using the last good answer.`);
      return { data };
    } catch {
      return null;
    }
  };

  let response: Response;
  try {
    response = await fetch(url, {
      headers: publicHeaders(),
      next: { revalidate: init?.revalidate ?? 60, tags: init?.tags },
      // Bounded, because a page that can degrade must not hang while it waits
      // to find out that it should. Measured at 5.7s for a dynamic route
      // against an unresolvable host — that is a visitor staring at nothing
      // before being shown a page that never needed the data.
      //
      // Eight seconds, matching PAYSTACK_TIMEOUT on the API side: long enough
      // for a cold free-tier instance that is genuinely coming back, short
      // enough that an outage is not also a hang.
      signal: AbortSignal.timeout(init?.timeoutMs ?? 8000),
    });
  } catch (error) {
    const stored = await lastGood("unreachable or too slow");
    if (stored) return stored.data;
    if (canDegrade) return degrade("unreachable or too slow");
    throw error;
  }

  if (!response.ok) {
    // A spun-down Render service answers 404 here; a crashed one 502 or 503.
    // None of them is a page-level error when the caller can render without
    // the data.
    const stored =
      canDegrade || response.status !== 404 ? await lastGood(`HTTP ${response.status}`) : null;
    if (stored) return stored.data;
    if (canDegrade) return degrade(`HTTP ${response.status}`);
    throw new ApiError(`Request failed (${response.status}).`, response.status);
  }

  try {
    const envelope = (await response.json()) as ApiEnvelope<T>;
    return envelope.data;
  } catch (error) {
    // 200 with a body that is not JSON: a proxy's holding page, a login wall,
    // an edge error rendered as HTML. Indistinguishable from an outage to the
    // page, so treated as one.
    if (canDegrade) return degrade("unreadable response");
    throw error;
  }
}

/**
 * Is the API answering right now?
 *
 * For a Server Component that wants to *tell the visitor* the site is running
 * without live data, rather than silently showing them an empty shop.
 *
 * **Cached for a minute, and that is load-bearing.** The obvious version uses
 * `cache: "no-store"` for a fresh answer every time, and doing that in the root
 * layout opts the *entire application* out of static rendering. It was
 * measured: every route in the build output flipped from `○ (Static)` to
 * `ƒ (Dynamic)`, turning a marketing site designed to be served from cache at
 * five thousand concurrent users into one that renders every page per request.
 * A banner is not worth that.
 *
 * A 60-second revalidate keeps the pages static and the staleness costs
 * nothing real: a page rendered in the minute before an outage shows no
 * banner, and `ApiStatusBanner` polls from the browser anyway. The reverse — a
 * banner lingering a minute after recovery — is resolved by that same poll.
 *
 * The timeout is short because a cold free-tier instance can take tens of
 * seconds to answer and no page may wait for that. An unknown answer counts as
 * "down", which is the safe direction: the cost is a banner shown when it need
 * not have been, rather than an empty shop shown with no explanation.
 */
/**
 * The health endpoint's absolute URL, for a browser to poll.
 *
 * Exported rather than rebuilt in the component so there is one definition of
 * where the API lives. `API_BASE_URL` already carries the `/api/v1` prefix.
 */
export function apiHealthUrl(): string {
  return `${API_BASE_URL.replace(/\/$/, "")}/health/`;
}

export async function apiReachable(timeoutMs = 4000): Promise<boolean> {
  const base = API_BASE_URL.replace(/\/$/, "");
  try {
    const response = await fetch(`${base}/health/`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
      next: { revalidate: 60 },
    });
    return response.ok;
  } catch {
    return false;
  }
}

export default apiClient;

/**
 * Does this browser hold a session worth trying to restore?
 *
 * Reads `kuyash_session`, the readable companion the server sets beside the
 * HttpOnly refresh cookie. It contains the literal "1" — no token, no
 * identity, no claim — so this answers exactly one question: is a refresh
 * attempt worth a round trip?
 *
 * **It is a hint, never a decision.** Nothing is authorised on the strength of
 * it. A forged one costs an attacker a wasted 401; a missing one costs a
 * signed-in user nothing, because any subsequent 401 from a real request still
 * triggers the normal refresh path. Treating it as proof of anything would be
 * the mistake — HttpOnly exists so that script cannot hold credentials, and
 * this deliberately holds none.
 *
 * Server-side it returns false: `document` does not exist, and a Server
 * Component has no business restoring anybody's session anyway.
 */
export function hasSessionHint(): boolean {
  if (typeof document === "undefined") return false;

  // Matched on a cookie boundary rather than with `includes`, so a cookie
  // merely *ending* in the name — `other_kuyash_session` — cannot satisfy it.
  // The name is letters, digits, "_" and "-" only, so it needs no escaping.
  return new RegExp(`(?:^|;\\s*)${sessionHintCookieName()}=1(?:;|$)`).test(document.cookie);
}

const DEFAULT_SESSION_HINT = "kuyash_session";

/**
 * The hint's name: `kuyash_session`, or `SESSION_HINT_COOKIE`.
 *
 * Staging's API is staging.api.kuyashfarm.com, so its hint is shared across
 * kuyashfarm.com, where production's site reads too. Staging names it
 * `kuyash_session_staging` (the backend's `SESSION_HINT_COOKIE_NAME`) so the
 * two never overwrite each other. A name the server would refuse falls back
 * to the default rather than building a broken pattern.
 */
export function sessionHintCookieName(): string {
  const configured = (process.env.SESSION_HINT_COOKIE ?? "").trim();
  return /^[A-Za-z0-9_-]{1,64}$/.test(configured) ? configured : DEFAULT_SESSION_HINT;
}
