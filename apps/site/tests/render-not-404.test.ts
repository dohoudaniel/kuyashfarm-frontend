import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * P8-A-1: a rate-limited server render turned a published page into a 404.
 *
 * Two halves. The site's server identifies itself to the API with
 * `X-Site-Server-Token`, so its renders get their own rate-limit bucket. And
 * only a 404 from the API means "not there": any other failure is thrown, so
 * Next keeps serving the page it has rather than caching a 404. A built-in
 * service or project, which can render without its record, still falls back.
 *
 * The token has no NEXT_PUBLIC_ prefix, so Next never puts it in browser code:
 * reading the variable is enough, and only a server has it set.
 */

const ORIGINAL = { api: process.env.API_URL, token: process.env.SITE_SERVER_TOKEN };

beforeEach(() => {
  vi.resetModules();
  process.env.API_URL = "https://api.example.test/api/v1";
  delete process.env.SITE_SERVER_TOKEN;
});

afterEach(() => {
  process.env.API_URL = ORIGINAL.api;
  if (ORIGINAL.token === undefined) delete process.env.SITE_SERVER_TOKEN;
  else process.env.SITE_SERVER_TOKEN = ORIGINAL.token;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function answering(status: number) {
  return vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () =>
    status === 200
      ? new Response(JSON.stringify({ success: true, message: "", data: { slug: "x" }, errors: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      : new Response("{}", { status, headers: { "content-type": "application/json" } }),
  );
}

function sentHeaders(fetchMock: ReturnType<typeof answering>): Record<string, string> {
  return fetchMock.mock.calls[0]![1]!.headers as Record<string, string>;
}

describe("the site's server names itself to the API", () => {
  it("sends the token when one is set", async () => {
    process.env.SITE_SERVER_TOKEN = "token-for-tests";
    const fetchMock = answering(200);
    vi.stubGlobal("fetch", fetchMock);
    const { fetchPublic } = await import("@kuyash/api/client");
    await fetchPublic("/categories/");
    expect(sentHeaders(fetchMock)["X-Site-Server-Token"]).toBe("token-for-tests");
  });

  it("sends nothing extra without one", async () => {
    const fetchMock = answering(200);
    vi.stubGlobal("fetch", fetchMock);
    const { fetchPublic } = await import("@kuyash/api/client");
    await fetchPublic("/categories/");
    expect(sentHeaders(fetchMock)).not.toHaveProperty("X-Site-Server-Token");
  });
});

describe("a service or project record", () => {
  it("is null when the API says there is none", async () => {
    vi.stubGlobal("fetch", answering(404));
    const { fetchShowcaseRecord } = await import("@kuyash/api/showcase");
    await expect(fetchShowcaseRecord("staff-made")).resolves.toBeNull();
  });

  it("is not turned into 'none' when the API is rate-limiting", async () => {
    vi.stubGlobal("fetch", answering(429));
    const { fetchShowcaseRecord } = await import("@kuyash/api/showcase");
    await expect(fetchShowcaseRecord("staff-made")).rejects.toMatchObject({ status: 429 });
  });

  it("is not turned into 'none' on a server fault", async () => {
    vi.stubGlobal("fetch", answering(503));
    const { fetchShowcaseRecord } = await import("@kuyash/api/showcase");
    await expect(fetchShowcaseRecord("staff-made")).rejects.toMatchObject({ status: 503 });
  });

  it("falls back to none for a built-in page, which renders without it", async () => {
    vi.stubGlobal("fetch", answering(429));
    const { fetchShowcaseRecord } = await import("@kuyash/api/showcase");
    await expect(fetchShowcaseRecord("groundnut-oil-production", { builtIn: true })).resolves.toBeNull();
  });
});

describe("an academy class", () => {
  it("is null when the API says there is none", async () => {
    vi.stubGlobal("fetch", answering(404));
    const { fetchClassPublicOrNull } = await import("@kuyash/api/academy");
    await expect(fetchClassPublicOrNull("gone")).resolves.toBeNull();
  });

  it("is not turned into 'none' when the API is rate-limiting", async () => {
    vi.stubGlobal("fetch", answering(429));
    const { fetchClassPublicOrNull } = await import("@kuyash/api/academy");
    await expect(fetchClassPublicOrNull("open-class")).rejects.toMatchObject({ status: 429 });
  });
});
