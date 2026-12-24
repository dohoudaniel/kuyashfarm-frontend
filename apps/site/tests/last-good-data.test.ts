import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A short API failure must not empty the shop (A4 FSEC-1).
 *
 * Pages are rebuilt every minute. If the API failed during a rebuild, the
 * empty fallback counted as a good page and replaced the one with products:
 * "Nothing is in stock right now". The site now shows the last answer it has.
 *
 * Next keeps that answer: a fetch with `revalidate: false` accepts it however
 * old it is. The signal is already aborted, so when there is none the call
 * ends at once instead of asking the failing API again.
 */

const ORIGINAL = process.env.API_URL;

beforeEach(() => {
  vi.resetModules();
  process.env.API_URL = "https://api.example.test/api/v1";
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  process.env.API_URL = ORIGINAL;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type Init = RequestInit & { next?: { revalidate?: number | false; tags?: string[] } };

/** Next's fetch: the API fails, and `stored` is what an earlier call left. */
function nextFetch(fault: number | "throws", stored: unknown) {
  return vi.fn(async (_url: string, init?: Init) => {
    if (init?.next?.revalidate === false) {
      if (stored === undefined) throw new DOMException("aborted", "AbortError");
      return new Response(JSON.stringify({ success: true, message: "", data: stored, errors: [] }));
    }
    if (fault === "throws") throw new TypeError("fetch failed");
    return new Response("{}", { status: fault });
  });
}

describe("fetchPublic when the API fails", () => {
  it.each([[429], [503], ["throws" as const]])("uses the last good answer after %s", async (fault) => {
    vi.stubGlobal("fetch", nextFetch(fault, ["tomatoes"]));
    const { fetchPublic } = await import("@kuyash/api/client");
    await expect(
      fetchPublic("/products/", { offlineFallback: [], tags: ["products"] }),
    ).resolves.toEqual(["tomatoes"]);
  });

  it("asks for it with the same request, so Next finds it, and never over the network", async () => {
    const fetchMock = nextFetch(503, ["tomatoes"]);
    vi.stubGlobal("fetch", fetchMock);
    const { fetchPublic } = await import("@kuyash/api/client");
    await fetchPublic("/products/", { offlineFallback: [], tags: ["products"] });

    const [first, second] = fetchMock.mock.calls;
    expect(second![0]).toBe(first![0]);
    expect(second![1]!.headers).toEqual(first![1]!.headers);
    expect(second![1]!.cache).toBeUndefined();
    expect(second![1]!.next).toEqual({ revalidate: false, tags: ["products"] });
    expect(second![1]!.signal!.aborted).toBe(true);
  });

  it("uses it for a page that has no fallback too, unless the answer was a 404", async () => {
    vi.stubGlobal("fetch", nextFetch(503, { slug: "tomatoes" }));
    let { fetchPublic } = await import("@kuyash/api/client");
    await expect(fetchPublic("/products/tomatoes/")).resolves.toEqual({ slug: "tomatoes" });

    vi.resetModules();
    vi.stubGlobal("fetch", nextFetch(404, { slug: "tomatoes" }));
    ({ fetchPublic } = await import("@kuyash/api/client"));
    await expect(fetchPublic("/products/tomatoes/")).rejects.toMatchObject({ status: 404 });
  });

  it("falls back as before when there is no earlier answer", async () => {
    vi.stubGlobal("fetch", nextFetch(503, undefined));
    const { fetchPublic } = await import("@kuyash/api/client");
    await expect(fetchPublic("/products/", { offlineFallback: [] })).resolves.toEqual([]);
    await expect(fetchPublic("/products/tomatoes/")).rejects.toMatchObject({ status: 503 });
  });
});
