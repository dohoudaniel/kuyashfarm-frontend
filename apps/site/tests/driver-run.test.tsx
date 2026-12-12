import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ApiError, NetworkError } from "@kuyash/api/client";
import type { DeliveryRun, DeliveryStop } from "@kuyash/api/admin";

/**
 * The driver's run on a phone (spec 23 SA-7 mockup, built in SA-8e).
 *
 * One stop at a time: the current stop's card (who, where, the cash, what to
 * hand over, the customer's note, Call and Directions) over a fixed bar with
 * "Couldn't deliver" and "Delivered". Then what is still to go and what is
 * done. No times or distances (SA-8 decision 2). Taps are queued on the phone
 * and sent when there is signal (decision 3); the owner chose an empty "Who
 * took it?" and that any stop still to go can be picked as the current one.
 */

const logout = vi.fn();
vi.mock("@kuyash/auth/AuthContext", () => ({
  useAuth: () => ({
    isLoading: false,
    isAuthenticated: true,
    user: { id: "u1", role: "CUSTOMER", is_driver: true },
    logout,
    refresh: vi.fn(),
  }),
}));

const admin = vi.hoisted(() => ({ myRuns: vi.fn(), markDelivered: vi.fn(), markFailed: vi.fn() }));
vi.mock("@kuyash/api/admin", () => ({
  myRuns: (...a: unknown[]) => admin.myRuns(...a),
  markDelivered: (...a: unknown[]) => admin.markDelivered(...a),
  markFailed: (...a: unknown[]) => admin.markFailed(...a),
}));

const DriverClient = (await import("@kuyash/backoffice/driver/DriverClient")).default;
const { farmToday, enqueue, saveRound, QUEUE_KEY, ROUND_KEY, RETRY_MS } = await import("@kuyash/backoffice/driver/offline");

function stop(id: string, sequence: number, extra: Partial<DeliveryStop> = {}): DeliveryStop {
  return {
    id, order_number: `KF-00${sequence}`, sequence, status: "PENDING", recipient_name: `Customer ${sequence}`,
    address: `${sequence} Market Road, Uke Karu`, phone: "0803 555 0142", amount_to_collect: null,
    cash_collected: null, delivered_at: null, received_by: "", failure_reason: "", notes: "", items: [],
    customer_notes: "", ...extra,
  };
}

const DONE = stop("s1", 1, {
  status: "DELIVERED", recipient_name: "Sani Ibrahim", received_by: "Sani", delivered_at: "2026-12-11T13:31:00Z",
});
const NEXT = stop("s2", 2, {
  recipient_name: "Ifeoma Nwosu", address: "12 Market Road, Uke Karu", amount_to_collect: "17200.00",
  items: [{ name: "Fresh Eggs", quantity: 2, unit: "crate" }, { name: "Catfish", quantity: 2, unit: "per kg" }],
  customer_notes: "Please call when you reach the Uke Karu junction. The gate is blue.",
});
const LATER = stop("s3", 3, { recipient_name: "Halal Fresh Mart", address: "Plot 7, Mararaba Road" });

function run(extra: Partial<DeliveryRun> = {}): DeliveryRun {
  return {
    id: "r1", driver: "d1", driver_name: "Emeka Musa", name: "Run 1 · Abuja", departs_at: "14:00:00",
    scheduled_for: farmToday(), status: "OUT", started_at: "2026-12-11T13:05:00Z", completed_at: null, notes: "",
    stops: [DONE, NEXT, LATER], stop_count: 3, ...extra,
  };
}

function setOnline(online: boolean) {
  Object.defineProperty(window.navigator, "onLine", { configurable: true, get: () => online });
}

beforeEach(() => {
  localStorage.clear();
  Object.values(admin).forEach((fn) => fn.mockReset());
  logout.mockReset();
  setOnline(true);
  admin.myRuns.mockResolvedValue([run()]);
  admin.markDelivered.mockImplementation(async (id: string, receivedBy: string) =>
    ({ ...NEXT, id, status: "DELIVERED", received_by: receivedBy, delivered_at: new Date().toISOString() }),
  );
  admin.markFailed.mockImplementation(async (id: string, reason: string) => ({ ...LATER, id, status: "FAILED", failure_reason: reason }));
});

afterEach(() => setOnline(true));

async function ready() {
  render(<DriverClient />);
  return screen.findByRole("region", { name: "Current stop" });
}

describe("the run", () => {
  it("names the run, the day and the driver, and shows progress without times or distances", async () => {
    await ready();
    expect(screen.getByRole("heading", { level: 1, name: "Run 1 · Abuja" })).toBeInTheDocument();
    expect(screen.getByText(/· Emeka Musa/)).toBeInTheDocument();
    expect(screen.getByText("Stop 2 is next.")).toBeInTheDocument();
    expect(screen.getByText(/^1 of 3$/)).toBeInTheDocument();
    expect(screen.getByText(/^Left/)).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/\bkm\b|about \d|back about/i);
  });

  it("shows the current stop: who, where, the cash, the goods, the note, Call and Directions", async () => {
    const current = await ready();
    expect(within(current).getByRole("heading", { name: "Ifeoma Nwosu" })).toBeInTheDocument();
    expect(current).toHaveTextContent("12 Market Road, Uke Karu");
    expect(current).toHaveTextContent("Stop 2 · KF-002");
    expect(within(current).getByText("Collect in cash").parentElement).toHaveTextContent("₦17,200.00");
    expect(current).toHaveTextContent("2 × Fresh Eggs");
    expect(current).toHaveTextContent("per crate");
    expect(current).toHaveTextContent("2 × Catfish");
    expect(current).toHaveTextContent("per kg");
    expect(current).toHaveTextContent("The gate is blue.");
    expect(within(current).getByRole("link", { name: /call/i })).toHaveAttribute("href", "tel:08035550142");
    expect(within(current).getByRole("link", { name: /directions/i })).toHaveAttribute(
      "href",
      "https://www.google.com/maps/dir/?api=1&destination=12%20Market%20Road%2C%20Uke%20Karu",
    );
  });

  it("lists what is still to go and what is done, and any stop to go can be made the current one", async () => {
    await ready();
    const toGo = screen.getByRole("list", { name: "Still to go" });
    expect(within(toGo).getAllByRole("listitem")).toHaveLength(1);
    expect(within(screen.getByRole("list", { name: "Done" })).getByText("Sani Ibrahim")).toBeInTheDocument();

    await userEvent.click(within(toGo).getByRole("button", { name: /halal fresh mart/i }));
    expect(within(screen.getByRole("region", { name: "Current stop" })).getByRole("heading", { name: "Halal Fresh Mart" })).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Still to go" })).getByRole("button", { name: /ifeoma nwosu/i })).toBeInTheDocument();
  });

  it("keeps today's run on the phone", async () => {
    await ready();
    const saved = JSON.parse(localStorage.getItem(ROUND_KEY)!);
    expect(saved).toMatchObject({ userId: "u1", day: farmToday() });
    expect(saved.runs[0].stops).toHaveLength(3);
  });

  it("offers no buttons on a run that has not left the farm", async () => {
    admin.myRuns.mockResolvedValue([run({ status: "PLANNED", started_at: null })]);
    await ready();
    expect(screen.getByText(/hasn't left the farm yet/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^delivered$/i })).toBeNull();
  });
});

describe("delivering", () => {
  it("asks who took it, in an empty box, and for the cash, then sends it", async () => {
    await ready();
    await userEvent.click(screen.getByRole("button", { name: /^delivered$/i }));
    const sheet = screen.getByRole("dialog", { name: /who took it/i });
    const name = within(sheet).getByRole("textbox", { name: /who took it/i });
    expect(name).toHaveValue("");
    expect(name).toHaveFocus();

    await userEvent.type(name, "Ifeoma");
    await userEvent.click(within(sheet).getByRole("button", { name: /mark as delivered/i }));
    expect(within(sheet).getByRole("alert")).toHaveTextContent(/tick that you collected ₦17,200\.00/i);
    expect(admin.markDelivered).not.toHaveBeenCalled();

    await userEvent.click(within(sheet).getByRole("checkbox", { name: /i collected ₦17,200\.00/i }));
    await userEvent.click(within(sheet).getByRole("button", { name: /mark as delivered/i }));

    await waitFor(() => expect(admin.markDelivered).toHaveBeenCalledWith("s2", "Ifeoma", { cashCollected: "17200.00" }));
    const done = screen.getByRole("list", { name: "Done" });
    await waitFor(() => expect(within(done).getByText("Ifeoma Nwosu").closest("li")).toHaveTextContent("Sent"));
    expect(localStorage.getItem(QUEUE_KEY)).toBeNull();
  });

  it("asks why it could not be delivered, and sends that", async () => {
    await ready();
    await userEvent.click(screen.getByRole("button", { name: /couldn't deliver/i }));
    const sheet = screen.getByRole("dialog", { name: /why could/i });
    await userEvent.click(within(sheet).getByRole("button", { name: /mark as not delivered/i }));
    expect(within(sheet).getByRole("alert")).toHaveTextContent(/say what happened/i);

    await userEvent.type(within(sheet).getByRole("textbox"), "Nobody home");
    await userEvent.click(within(sheet).getByRole("button", { name: /mark as not delivered/i }));
    await waitFor(() => expect(admin.markFailed).toHaveBeenCalledWith("s2", "Nobody home"));
  });

  it("closes the question with Cancel or Escape and sends nothing", async () => {
    await ready();
    await userEvent.click(screen.getByRole("button", { name: /^delivered$/i }));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /couldn't deliver/i }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(admin.markDelivered).not.toHaveBeenCalled();
    expect(admin.markFailed).not.toHaveBeenCalled();
  });
});

describe("without signal", () => {
  it("keeps the tap on the phone, says so, and sends it when signal returns", async () => {
    admin.markFailed.mockRejectedValueOnce(new NetworkError());
    await ready();
    await userEvent.click(screen.getByRole("button", { name: /couldn't deliver/i }));
    await userEvent.type(within(screen.getByRole("dialog")).getByRole("textbox"), "Gate locked");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /mark as not delivered/i }));

    const done = screen.getByRole("list", { name: "Done" });
    await waitFor(() => expect(within(done).getByText("Ifeoma Nwosu").closest("li")).toHaveTextContent("Waiting to send"));
    expect(screen.getByRole("status", { name: "Connection" })).toHaveTextContent("Offline · 1 to send");
    expect(JSON.parse(localStorage.getItem(QUEUE_KEY)!)).toHaveLength(1);

    await act(async () => {
      window.dispatchEvent(new Event("online"));
    });
    await waitFor(() => expect(admin.markFailed).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByRole("status", { name: "Connection" })).toHaveTextContent("All sent"));
    expect(localStorage.getItem(QUEUE_KEY)).toBeNull();
  });

  it("tries a waiting tap again on its own, though the phone never says it is back online", async () => {
    // P8-H-1: a phone on a weak connection reports itself online all along, so
    // no "online" event comes. The tap must not wait for the next one.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      admin.markFailed.mockRejectedValueOnce(new NetworkError());
      await ready();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      await user.click(screen.getByRole("button", { name: /couldn't deliver/i }));
      await user.type(within(screen.getByRole("dialog")).getByRole("textbox"), "Gate locked");
      await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: /mark as not delivered/i }));
      await screen.findByText("Waiting to send");
      expect(admin.markFailed).toHaveBeenCalledTimes(1);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(RETRY_MS);
      });
      await waitFor(() => expect(admin.markFailed).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(screen.getByRole("status", { name: "Connection" })).toHaveTextContent("All sent"));
    } finally {
      vi.useRealTimers();
    }
  });

  it("tries a waiting tap again when the driver comes back to the app", async () => {
    admin.markFailed.mockRejectedValueOnce(new NetworkError());
    await ready();
    await userEvent.click(screen.getByRole("button", { name: /couldn't deliver/i }));
    await userEvent.type(within(screen.getByRole("dialog")).getByRole("textbox"), "Gate locked");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /mark as not delivered/i }));
    await screen.findByText("Waiting to send");

    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await waitFor(() => expect(admin.markFailed).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByRole("status", { name: "Connection" })).toHaveTextContent("All sent"));
  });

  it("does not keep trying once every tap is sent", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      await ready();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(RETRY_MS * 3);
      });
      expect(admin.markFailed).not.toHaveBeenCalled();
      expect(admin.markDelivered).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("reloads the run only after the waiting taps have landed", async () => {
    // Sending and reloading at once let the reload bring back the server's
    // copy from before the tap, and the stop came back as still to deliver.
    let failedOnServer = false;
    // The server answers as it was when the request arrived, and the answer is slow.
    admin.myRuns.mockImplementation(async () => {
      const snapshot = [
        run({ stops: [DONE, failedOnServer ? { ...NEXT, status: "FAILED", failure_reason: "Gate locked" } : NEXT, LATER] }),
      ];
      await new Promise((resolve) => setTimeout(resolve, 60));
      return snapshot;
    });
    admin.markFailed.mockRejectedValueOnce(new NetworkError());
    await ready();
    await userEvent.click(screen.getByRole("button", { name: /couldn't deliver/i }));
    await userEvent.type(within(screen.getByRole("dialog")).getByRole("textbox"), "Gate locked");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /mark as not delivered/i }));
    await screen.findByText("Waiting to send");

    admin.markFailed.mockImplementation(async (id: string, reason: string) => {
      await new Promise((resolve) => setTimeout(resolve, 30));
      failedOnServer = true;
      return { ...NEXT, id, status: "FAILED", failure_reason: reason };
    });
    await act(async () => {
      window.dispatchEvent(new Event("online"));
    });
    await waitFor(() => expect(screen.getByRole("status", { name: "Connection" })).toHaveTextContent("All sent"));
    await waitFor(() => expect(admin.myRuns).toHaveBeenCalledTimes(2));
    await new Promise((resolve) => setTimeout(resolve, 150));
    const current = screen.getByRole("region", { name: "Current stop" });
    expect(within(current).getByRole("heading", { name: "Halal Fresh Mart" })).toBeInTheDocument();
  });

  it("opens today's saved run when the run cannot be fetched", async () => {
    saveRound("u1", farmToday(), [run()]);
    admin.myRuns.mockRejectedValue(new NetworkError());
    setOnline(false);
    await ready();
    expect(screen.getByRole("heading", { level: 1, name: "Run 1 · Abuja" })).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Connection" })).toHaveTextContent("Offline");
    expect(screen.getByText(/saved on this phone/i)).toBeInTheDocument();
  });

  it("shows a tap the server refused, with its reason, to try again or remove", async () => {
    enqueue({ userId: "u1", stopId: "s2", orderNumber: "KF-002", kind: "delivered", receivedBy: "Ifeoma", cashCollected: "100.00" });
    admin.markDelivered.mockRejectedValueOnce(new ApiError("Collect the full total: ₦17,200.00.", 400));
    render(<DriverClient />);

    const done = await screen.findByRole("list", { name: "Done" });
    const row = await within(done).findByText("Ifeoma Nwosu").then((el) => el.closest("li")!);
    await waitFor(() => expect(row).toHaveTextContent("Not sent"));
    expect(row).toHaveTextContent("Collect the full total: ₦17,200.00.");

    await userEvent.click(within(row).getByRole("button", { name: /remove/i }));
    const dialog = screen.getByRole("dialog", { name: /remove this tap/i });
    await userEvent.click(within(dialog).getByRole("button", { name: /^remove tap$/i }));
    await waitFor(() =>
      expect(within(screen.getByRole("region", { name: "Current stop" })).getByRole("heading", { name: "Ifeoma Nwosu" })).toBeInTheDocument(),
    );
    expect(localStorage.getItem(QUEUE_KEY)).toBeNull();
  });
});

describe("signing out", () => {
  it("wipes the run from the phone, and asks first when taps are not sent yet", async () => {
    await ready();
    enqueue({ userId: "u1", stopId: "s3", orderNumber: "KF-003", kind: "failed", reason: "Closed" });
    await userEvent.click(screen.getByRole("button", { name: /sign out/i }));
    const dialog = screen.getByRole("dialog", { name: /sign out/i });
    expect(dialog).toHaveTextContent(/1 tap has not been sent/i);
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(logout).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: /sign out/i }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /sign out anyway/i }));
    await waitFor(() => expect(logout).toHaveBeenCalled());
    expect(localStorage.getItem(ROUND_KEY)).toBeNull();
    expect(localStorage.getItem(QUEUE_KEY)).toBeNull();
  });
});
