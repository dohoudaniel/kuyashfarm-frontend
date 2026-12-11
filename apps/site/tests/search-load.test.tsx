import { useCallback } from "react";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Lists load at once when a screen opens, and wait for typing to stop after
 * that (the admin-ledger flake).
 *
 * Six list screens waited 300 ms before asking for their first page, a
 * debounce meant for the search box. People waited for nothing, and every
 * test of those screens spent 300 ms of each wait's one-second allowance on
 * it, so the first test in a file ran out on a busy machine.
 */

const { useSearchLoad, SEARCH_DEBOUNCE_MS } = await import("@kuyash/backoffice/parts/useSearchLoad");

const admin = vi.hoisted(() => ({
  listInventory: vi.fn(),
  restock: vi.fn(),
  adjustStock: vi.fn(),
  listLedger: vi.fn(),
  checkLedger: vi.fn(),
}));
vi.mock("@kuyash/api/admin", () => admin);

const InventoryClient = (await import("@kuyash/backoffice/inventory/InventoryClient")).default;

function Probe({ query, load }: { query: string; load: (query: string) => void }) {
  useSearchLoad(useCallback(() => load(query), [load, query]));
  return <p>{query}</p>;
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("useSearchLoad", () => {
  it("loads at once the first time", () => {
    const load = vi.fn();
    render(<Probe query="" load={load} />);
    act(() => void vi.advanceTimersByTime(0));
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("waits for typing to stop after that, and sends only the last", () => {
    const load = vi.fn();
    const { rerender } = render(<Probe query="" load={load} />);
    act(() => void vi.advanceTimersByTime(0));

    rerender(<Probe query="t" load={load} />);
    act(() => void vi.advanceTimersByTime(100));
    rerender(<Probe query="to" load={load} />);
    act(() => void vi.advanceTimersByTime(100));
    rerender(<Probe query="tom" load={load} />);
    act(() => void vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 1));
    expect(load).toHaveBeenCalledTimes(1);

    act(() => void vi.advanceTimersByTime(1));
    expect(load).toHaveBeenCalledTimes(2);
    expect(load).toHaveBeenLastCalledWith("tom");
    expect(screen.getByText("tom")).toBeInTheDocument();
  });

  it("debounces by 300 ms", () => {
    expect(SEARCH_DEBOUNCE_MS).toBe(300);
  });
});

describe("a list screen", () => {
  it("asks for its first page as it opens, not 300 ms later", async () => {
    admin.listInventory.mockResolvedValue({ results: [], count: 0 });
    render(<InventoryClient />);
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(admin.listInventory).toHaveBeenCalledTimes(1);
  });
});
