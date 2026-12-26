/**
 * What opening a page asks the API for (A4 FE-19). Signed in, each full load
 * asked who it was without a token (a certain 401), then fetched and merged a
 * guest's basket nobody had filled.
 */
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { apiClient } from "@kuyash/api/client";
import { AuthProvider } from "@kuyash/auth/AuthContext";
import { useCartStore } from "@kuyash/site-kit/store/useCartStore";

vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
const { Navbar } = await import("@/components/layout/Navbar");

const USER = { id: "1", email: "ada@example.com", full_name: "Ada", apps: [], is_email_verified: true };
let asked: string[] = [];
let refreshAnswers = 200;

const answer = (status: number, data: unknown = null) =>
  new Response(JSON.stringify({ success: status < 400, message: "", data, errors: [] }), {
    status, headers: { "content-type": "application/json" },
  });

beforeEach(() => {
  asked = [];
  refreshAnswers = 200;
  localStorage.clear();
  apiClient.setAccessToken(null);
  useCartStore.getState().reset();
  vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
    const path = new URL(String(input)).pathname.replace("/api/v1", "");
    const signedIn = (init?.headers as Record<string, string>)?.Authorization === "Bearer t";
    let given = answer(200, { id: "c", items: [], item_count: 0, subtotal: "0.00", updated_at: "" });
    if (path === "/auth/refresh/") given = answer(refreshAnswers, { access_token: "t" });
    if (path === "/auth/me/") given = signedIn ? answer(200, USER) : answer(401);
    if (path === "/notifications/") given = answer(200, { results: [], count: 0 });
    asked.push(`${path} ${path === "/cart/" ? (signedIn ? "theirs" : "guest") : given.status}`);
    return given;
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.cookie = "kuyash_session=; max-age=0";
});

const open = () => act(async () => {
  render(<AuthProvider><Navbar /></AuthProvider>);
  await new Promise((resolve) => setTimeout(resolve, 50));
});

it("asks a signed-in customer's page for the session, who it is and their basket", async () => {
  document.cookie = "kuyash_session=1";
  await open();
  expect(asked).toEqual(["/auth/refresh/ 200", "/auth/me/ 200", "/cart/ theirs"]);
});

it("asks a guest's page for the basket only", async () => {
  await open();
  expect(asked).toEqual(["/cart/ guest"]);
});

it("treats an ended session as a guest's, after asking once", async () => {
  document.cookie = "kuyash_session=1";
  refreshAnswers = 401;
  await open();
  expect(asked).toEqual(["/auth/refresh/ 401", "/cart/ guest"]);
});
