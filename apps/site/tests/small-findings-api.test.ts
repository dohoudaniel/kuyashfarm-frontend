/**
 * What is sent to the API, and what is made of its refusals (A4, the low
 * findings).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { adjustStock, updateInstructor } from "@kuyash/api/admin";
import { isSafeHref } from "@kuyash/api/blog-content";
import { ApiError, apiClient } from "@kuyash/api/client";

const fetchMock = vi.fn();

function answers(status: number, body: object) {
  fetchMock.mockImplementation(async () => new Response(JSON.stringify(body), { status }));
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("a refusal about one part of the address", () => {
  it("reaches the box it is about (FE-20)", async () => {
    answers(400, {
      success: false,
      message: "We don't recognise that state.",
      data: null,
      errors: [
        { field: "shipping_address", messages: { state: ["We don't recognise that state."] } },
        { field: "email", messages: ["Enter a valid email address."] },
      ],
    });
    const refusal = await apiClient.post("/checkout/orders/", {}).catch((caught: unknown) => caught);
    expect(refusal).toBeInstanceOf(ApiError);
    expect((refusal as ApiError).fieldErrors).toEqual({
      state: ["We don't recognise that state."],
      email: ["Enter a valid email address."],
    });
  });
});

describe("a stock count", () => {
  it("says which figure the clerk was looking at (BIZ-25)", async () => {
    answers(200, { success: true, message: "", data: {}, errors: [] });
    await adjustStock("fresh-eggs", 37, 40, "Spoiled");
    const body = JSON.parse(fetchMock.mock.calls.at(-1)![1].body as string);
    expect(body).toEqual({ new_quantity: 37, expected_quantity: 40, notes: "Spoiled" });
  });
});

describe("an instructor's new photograph", () => {
  it("is kept when they have no specialties (FE-27)", async () => {
    answers(200, { success: true, message: "", data: {}, errors: [] });
    const photo = new File(["x"], "ada.jpg", { type: "image/jpeg" });
    await updateInstructor("1", { name: "Ada", specialties: [] }, photo);

    const sent = fetchMock.mock.calls.map(([, init]) => init.body as string | FormData);
    expect(sent.some((body) => typeof body === "string" && body.includes('"specialties":[]'))).toBe(true);
    expect(sent.some((body) => body instanceof FormData && body.get("photo") instanceof File)).toBe(true);
  });
});

describe("a link in an article", () => {
  it("has no backslash, which a browser reads as another site (SEC-18)", () => {
    for (const href of ["/\\evil.example", "/a\\b", "https://a.example/\\b", "/a\u0001b"]) {
      expect(isSafeHref(href)).toBe(false);
    }
    expect(isSafeHref("/shop?category=eggs")).toBe(true);
    expect(isSafeHref("https://kuyashfarm.com/a-b_c")).toBe(true);
  });
});
