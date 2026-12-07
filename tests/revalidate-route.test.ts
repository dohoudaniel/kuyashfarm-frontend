import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * POST /api/revalidate (Phase 6, CMS-1).
 *
 * The backend calls this after a back-office save, so the public pages built
 * from that content are rebuilt on their next visit instead of after the 60 to
 * 300 second revalidation window. It can throw away the whole site's cache, so
 * it answers only a caller holding the shared secret, and only for tags that
 * look like ours.
 */

const revalidateTag = vi.fn();
vi.mock("next/cache", () => ({ revalidateTag: (...a: unknown[]) => revalidateTag(...a) }));

const { POST } = await import("@/app/api/revalidate/route");

const SECRET = "test-revalidate-secret-0123456789abcdef";

function call(body: unknown, auth: string | null = `Bearer ${SECRET}`): Promise<Response> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (auth !== null) headers.authorization = auth;
  return POST(
    new Request("http://localhost/api/revalidate", {
      method: "POST",
      headers,
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  revalidateTag.mockReset();
  vi.stubEnv("REVALIDATE_SECRET", SECRET);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/revalidate", () => {
  it("expires exactly the tags it is sent, at once", async () => {
    const response = await call({ tags: ["products", "product:bananas"] });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ revalidated: ["products", "product:bananas"] });
    expect(revalidateTag.mock.calls).toEqual([
      ["products", { expire: 0 }],
      ["product:bananas", { expire: 0 }],
    ]);
  });

  it.each([
    ["no header", null],
    ["a wrong secret", "Bearer not-the-secret"],
    ["the secret without the scheme", SECRET],
  ])("refuses %s", async (_label, auth) => {
    const response = await call({ tags: ["products"] }, auth);

    expect(response.status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("refuses everything when no secret is configured", async () => {
    vi.stubEnv("REVALIDATE_SECRET", "");

    const response = await call({ tags: ["products"] }, "Bearer ");

    expect(response.status).toBe(503);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it.each([
    ["not JSON", "{"],
    ["no tags", {}],
    ["an empty list", { tags: [] }],
    ["a tag that is not ours", { tags: ["../../etc"] }],
    ["a tag that is too long", { tags: [`product:${"x".repeat(300)}`] }],
    ["too many tags", { tags: Array.from({ length: 101 }, (_, i) => `product:p${i}`) }],
  ])("refuses a body with %s", async (_label, body) => {
    const response = await call(body);

    expect(response.status).toBe(400);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
