import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The driver app's guard without signal (spec 23, SA-8e).
 *
 * A driver whose session lapsed at a gate with no signal cannot sign in, and
 * must still see today's run: the phone kept it. With signal and an API that
 * answers, signing in is possible, so the guard sends them to do it.
 */

const auth = vi.hoisted(() => ({
  state: {
    isLoading: false,
    sessionUnconfirmed: false,
    isAuthenticated: false,
    isBackOffice: false,
    user: null as null | { id: string; role: string; is_driver: boolean },
    refresh: vi.fn(async () => {}),
  },
}));
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => auth.state,
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@kuyash/backoffice/driver/DriverClient", () => ({ default: () => <p>today&apos;s round</p> }));

const api = vi.hoisted(() => ({ reachable: vi.fn(async () => false) }));
vi.mock("@kuyash/api/client", async (original) => ({
  ...(await original<typeof import("@kuyash/api/client")>()),
  apiReachable: api.reachable,
}));

const { DriverApp } = await import("@kuyash/backoffice/driver/DriverApp");
const { farmToday, saveRound } = await import("@kuyash/backoffice/driver/offline");

const assign = vi.fn();
let online = true;

beforeEach(() => {
  localStorage.clear();
  assign.mockReset();
  api.reachable.mockReset();
  auth.state.refresh.mockReset();
  online = true;
  vi.stubGlobal("location", { ...window.location, href: "https://driver.example.invalid/", assign });
  vi.spyOn(navigator, "onLine", "get").mockImplementation(() => online);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("signed out, with today's run saved on the phone", () => {
  beforeEach(() => saveRound("u1", farmToday(), []));

  it("opens the run while the session cannot be checked", async () => {
    online = false;
    Object.assign(auth.state, { isLoading: true, sessionUnconfirmed: true });
    render(<DriverApp siteUrl="https://kuyashfarm.example.invalid" />);
    expect(await screen.findByText("today's round")).toBeInTheDocument();
    Object.assign(auth.state, { isLoading: false, sessionUnconfirmed: false });
  });

  it("opens the run when the phone has no signal", async () => {
    online = false;
    render(<DriverApp siteUrl="https://kuyashfarm.example.invalid" />);
    expect(await screen.findByText("today's round")).toBeInTheDocument();
    expect(assign).not.toHaveBeenCalled();
  });

  it("opens the run when the API cannot be reached", async () => {
    api.reachable.mockResolvedValue(false);
    render(<DriverApp siteUrl="https://kuyashfarm.example.invalid" />);
    expect(await screen.findByText("today's round")).toBeInTheDocument();
    expect(assign).not.toHaveBeenCalled();
  });

  it("sends them to sign in when the API answers", async () => {
    api.reachable.mockResolvedValue(true);
    render(<DriverApp siteUrl="https://kuyashfarm.example.invalid" />);
    await waitFor(() => expect(assign).toHaveBeenCalled());
    expect(screen.queryByText("today's round")).not.toBeInTheDocument();
  });

  it("tries the session again when the signal comes back", async () => {
    online = false;
    render(<DriverApp siteUrl="https://kuyashfarm.example.invalid" />);
    await screen.findByText("today's round");
    online = true;
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    await waitFor(() => expect(auth.state.refresh).toHaveBeenCalled());
  });
});

it("never opens yesterday's run", async () => {
  saveRound("u1", "2026-01-01", []);
  online = false;
  render(<DriverApp siteUrl="https://kuyashfarm.example.invalid" />);
  await waitFor(() => expect(assign).toHaveBeenCalled());
  expect(screen.queryByText("today's round")).not.toBeInTheDocument();
});
