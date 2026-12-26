/**
 * Two people on one browser (A4 AUTH-18). Tab 1 is Ada's. In tab 2 she signs
 * out and Bola signs in. When Ada's token ran out, tab 1 quietly carried on
 * with Bola's session: the header said Ada, and what she saved went to Bola.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiClient, apiClient } from "@kuyash/api/client";

const reload = vi.hoisted(() => vi.fn());
vi.mock("@kuyash/auth/reload", () => ({ reloadPage: reload }));
const { AuthProvider, useAuth } = await import("@kuyash/auth/AuthContext");

const ADA = { id: "ada", email: "ada@example.com", full_name: "Ada", apps: [] };
const answer = (status: number, data: unknown = null) =>
  new Response(JSON.stringify({ success: status < 400, message: "", data, errors: [] }), { status });

/** The API as this browser meets it: every token but the newest has run out. */
function api(session: { user: string; token: string }) {
  const saved: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith("/auth/refresh/")) return answer(200, { access_token: session.token, user_id: session.user });
    if (url.endsWith("/auth/logout/")) return answer(200);
    if ((init?.headers as Record<string, string>).Authorization !== `Bearer ${session.token}`) return answer(401);
    if (init?.method === "POST") saved.push(session.user);
    return answer(200, url.endsWith("/auth/me/") ? ADA : {});
  }));
  return saved;
}

/** Every open channel of a name hears the others, as in a browser. */
const channels = new Set<Channel>();
class Channel {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  constructor(readonly name: string) {
    channels.add(this);
  }
  postMessage(data: unknown) {
    for (const other of channels) if (other !== this && other.name === this.name) other.onmessage?.({ data });
  }
  close() {
    channels.delete(this);
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  document.cookie = "kuyash_session=1";
  apiClient.setAccessToken(null);
  vi.stubGlobal("BroadcastChannel", Channel);
});
afterEach(() => {
  cleanup();
  channels.clear();
  vi.unstubAllGlobals();
});

describe("the client", () => {
  function client() {
    const mine = new ApiClient("http://api.test/api/v1");
    const other = vi.fn();
    mine.setOtherUserHandler(other);
    mine.setSessionUser("ada");
    mine.setAccessToken("old");
    return { mine, other };
  }

  it("sends nothing as somebody else, and says who it found", async () => {
    const saved = api({ user: "bola", token: "new" });
    const { mine, other } = client();
    await expect(mine.post("/account/addresses/", { city: "Karu" })).rejects.toMatchObject({ status: 401 });
    expect(saved).toEqual([]);
    expect(other).toHaveBeenCalledOnce();
    expect(mine.getAccessToken()).toBeNull();
  });

  it("carries on when it is the same person", async () => {
    const saved = api({ user: "ada", token: "new" });
    const { mine, other } = client();
    await mine.post("/account/addresses/", { city: "Karu" });
    expect(saved).toEqual(["ada"]);
    expect(other).not.toHaveBeenCalled();
  });
});

function Page() {
  const { user, isLoading, logout } = useAuth();
  return (
    <>
      <p>{isLoading ? "looking" : (user?.full_name ?? "nobody")}</p>
      <button onClick={() => void logout()}>Sign out</button>
    </>
  );
}

describe("the other tabs", () => {
  const signedOut = vi.fn();
  async function adasTab() {
    api({ user: "ada", token: "t" });
    render(<AuthProvider onSignOut={signedOut}><Page /></AuthProvider>);
    await screen.findByText("Ada");
    return new Channel("kuyash-session");
  }
  const hear = (from: Channel, userId: string | null) => act(async () => from.postMessage({ userId }));

  it("sign out when one does", async () => {
    await hear(await adasTab(), null);
    expect(screen.getByText("nobody")).toBeInTheDocument();
    expect(apiClient.getAccessToken()).toBeNull();
    expect(signedOut).toHaveBeenCalled();
  });

  it("start again when somebody else signs in", async () => {
    await hear(await adasTab(), "bola");
    expect(reload).toHaveBeenCalledOnce();
  });

  it("carry on when the same person signs in again", async () => {
    await hear(await adasTab(), "ada");
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByText("Ada")).toBeInTheDocument();
  });

  it("are told when this one signs out", async () => {
    const other = await adasTab();
    const heard = vi.fn();
    other.onmessage = (event) => heard(event.data);
    fireEvent.click(screen.getByRole("button", { name: /sign out/i }));
    await screen.findByText("nobody");
    expect(heard).toHaveBeenCalledWith({ userId: null });
  });
});
