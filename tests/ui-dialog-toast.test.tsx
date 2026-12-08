import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";

import { ConfirmDialog, Toast, Toaster, showToast } from "@/components/ui";
import { NotificationToast } from "@/components/ui/NotificationToast";

/**
 * ConfirmDialog and Toast (DS-5).
 *
 * ConfirmDialog replaces `window.confirm()` in the back office (step 6): it
 * must trap focus, close on Escape and hand focus back to what opened it.
 * Toast absorbs NotificationToast: a polite live region that dismisses
 * itself and can carry one action.
 */

function DeleteFlow({ onConfirm = vi.fn(), destructive = true }: { onConfirm?: () => void; destructive?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Delete product
      </button>
      <ConfirmDialog
        open={open}
        title="Delete Brown eggs?"
        description="This cannot be undone."
        confirmLabel="Delete product"
        destructive={destructive}
        onConfirm={() => {
          onConfirm();
          setOpen(false);
        }}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}

describe("ConfirmDialog", () => {
  it("is a labelled modal dialog with a named confirm button", async () => {
    render(<DeleteFlow />);
    await userEvent.click(screen.getByRole("button", { name: "Delete product" }));
    const dialog = screen.getByRole("dialog", { name: "Delete Brown eggs?" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAccessibleDescription("This cannot be undone.");
    const confirm = screen.getAllByRole("button", { name: "Delete product" }).find((b) => dialog.contains(b))!;
    expect(confirm).toHaveClass("bg-tone-danger");
  });

  it("uses the primary action when not destructive", async () => {
    render(<DeleteFlow destructive={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete product" }));
    const dialog = screen.getByRole("dialog");
    const confirm = screen.getAllByRole("button", { name: "Delete product" }).find((b) => dialog.contains(b))!;
    expect(confirm).toHaveClass("bg-action");
  });

  it("starts on Cancel and keeps Tab inside the dialog", async () => {
    render(<DeleteFlow />);
    await userEvent.click(screen.getByRole("button", { name: "Delete product" }));
    const dialog = screen.getByRole("dialog");
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    for (let i = 0; i < 5; i++) {
      await userEvent.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
    for (let i = 0; i < 5; i++) {
      await userEvent.tab({ shift: true });
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
  });

  it("closes on Escape and returns focus to the trigger", async () => {
    render(<DeleteFlow />);
    const trigger = screen.getByRole("button", { name: "Delete product" });
    await userEvent.click(trigger);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("confirms", async () => {
    const onConfirm = vi.fn();
    render(<DeleteFlow onConfirm={onConfirm} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete product" }));
    const dialog = screen.getByRole("dialog");
    await userEvent.click(screen.getAllByRole("button", { name: "Delete product" }).find((b) => dialog.contains(b))!);
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders nothing when closed", () => {
    render(
      <ConfirmDialog open={false} title="Hidden" confirmLabel="OK" onConfirm={vi.fn()} onCancel={vi.fn()} />,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("Toast", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders a tone, a title, a message and an optional action", () => {
    render(
      <Toast
        tone="success"
        title="Added to basket"
        message="Brown eggs, 1 crate"
        action={{ label: "View basket", href: "/cart" }}
        onDismiss={vi.fn()}
      />,
    );
    expect(screen.getByText("Added to basket")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View basket" })).toHaveAttribute("href", "/cart");
    const close = screen.getByRole("button", { name: "Close notification" });
    expect(close).toHaveClass("h-11", "w-11");
  });

  it("dismisses itself after its duration", () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(<Toast tone="info" title="Saved" onDismiss={onDismiss} duration={4000} />);
    act(() => vi.advanceTimersByTime(3999));
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it("waits while the pointer is on it", () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(<Toast tone="info" title="Saved" onDismiss={onDismiss} duration={4000} />);
    fireEvent.mouseEnter(screen.getByText("Saved").closest("[data-toast]")!);
    act(() => vi.advanceTimersByTime(10000));
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.mouseLeave(screen.getByText("Saved").closest("[data-toast]")!);
    act(() => vi.advanceTimersByTime(4000));
    expect(onDismiss).toHaveBeenCalledOnce();
  });
});

describe("Toaster", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("is a polite live region that exists before anything is announced", () => {
    render(<Toaster />);
    const region = screen.getByRole("status");
    expect(region).toHaveAttribute("aria-live", "polite");
    expect(region).toBeEmptyDOMElement();
  });

  it("shows a toast raised anywhere, and removes it after five seconds", () => {
    vi.useFakeTimers();
    render(<Toaster />);
    act(() => showToast({ tone: "success", title: "Order placed", action: { label: "View order", href: "/orders" } }));
    expect(screen.getByRole("status")).toHaveTextContent("Order placed");
    expect(screen.getByRole("link", { name: "View order" })).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.queryByText("Order placed")).not.toBeInTheDocument();
  });

  it("closes a toast on request", async () => {
    render(<Toaster />);
    act(() => showToast({ tone: "error", title: "Could not save" }));
    await userEvent.click(screen.getByRole("button", { name: "Close notification" }));
    expect(screen.queryByText("Could not save")).not.toBeInTheDocument();
  });

  it("still answers the kuyash-notification event as NotificationToast", () => {
    render(<NotificationToast />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent("kuyash-notification", {
          detail: { id: "n1", type: "warning", title: "Low stock", message: "Three left", timestamp: new Date(), read: false },
        }),
      );
    });
    expect(screen.getByText("Low stock")).toBeInTheDocument();
    expect(screen.getByText("Three left")).toBeInTheDocument();
  });
});
