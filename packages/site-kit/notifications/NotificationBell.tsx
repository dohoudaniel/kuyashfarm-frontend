"use client";

/**
 * The notification bell.
 *
 * Four endpoints have existed since Phase 6 with nothing reading them. That is
 * not a cosmetic gap: `notify_staff` writes low-stock warnings, new-application
 * alerts and failed-delivery notices to that table, and the only way to see one
 * was Django Admin — which is off in production. Staff were being told things
 * nowhere they could read them.
 *
 * Three decisions:
 *
 * **The badge is not polled at all.** It used to be, every thirty seconds. At
 * 5,000 concurrent users that is 167 requests a second for a number that is
 * almost always zero, against a backend that serves 8 requests at a time — the
 * single largest consumer of capacity in the product, and it rendered a dot.
 * The API now attaches `X-Unread-Notifications` to every authenticated
 * response, so the count arrives on requests the app already makes.
 *
 * **The list is still fetched on demand.** Only when the panel opens. Pulling a
 * page of notifications to render one number wastes a mobile data allowance,
 * and the warehouse runs this on a phone.
 *
 * **Opening one marks it read; nothing marks itself read on render.** A badge
 * that clears because a panel happened to mount tells you there was something
 * without telling you what.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Loader2 } from "lucide-react";

import {
  listNotifications,
  markAllRead,
  markRead,
  unreadCount,
  type Notification,
} from "@kuyash/api/notifications";
import { apiClient } from "@kuyash/api/client";
import { useAuth } from "@kuyash/auth/AuthContext";
import { cn } from "@kuyash/ui/utils";

/**
 * `resolveLink` turns a stored link into an address for the app showing the
 * bell. The API stores back-office links as `/admin/...`; a back-office app at
 * its own host passes a resolver (`useBackofficeRouting().fromStored`).
 */
export function NotificationBell({ resolveLink = (link: string) => link }: { resolveLink?: (link: string) => string } = {}) {
  const { isAuthenticated } = useAuth();

  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const panel = useRef<HTMLDivElement>(null);

  /**
   * The count arrives on responses the app is already making.
   *
   * This used to be a thirty-second `setInterval` calling
   * `/notifications/unread-count/`. At the 5,000 concurrent users the product
   * is sized for, that is 167 requests a second against a backend that serves
   * 8 at a time — roughly 40% of the entire system's capacity, spent on a
   * number that is almost always zero.
   *
   * The API now attaches `X-Unread-Notifications` to every authenticated
   * response, so the badge updates as the user navigates and costs nothing.
   * One deliberate read on mount covers the case where nothing else has
   * fetched yet — a page opened directly on a route with no other requests.
   */
  useEffect(() => {
    if (!isAuthenticated) {
      setUnread(0);
      apiClient.onUnreadCount = undefined;
      return;
    }

    apiClient.onUnreadCount = setUnread;

    // Seeds the badge on a cold open. Every subsequent update is free.
    void unreadCount()
      .then(({ unread: count }) => setUnread(count))
      .catch(() => {
        // A failed background read is not worth an error banner; the next
        // response the user triggers will carry the count anyway.
      });

    return () => {
      apiClient.onUnreadCount = undefined;
    };
  }, [isAuthenticated]);

  // Close on a click anywhere else, which is what people expect of a popover.
  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      if (panel.current && !panel.current.contains(event.target as Node)) setOpen(false);
    }
    function onEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onEscape);
    };
  }, [open]);

  /** Re-read the count after an optimistic update turned out to be wrong. */
  const resync = useCallback(
    () =>
      unreadCount()
        .then(({ unread: count }) => setUnread(count))
        .catch(() => undefined),
    [],
  );

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (!next) return;

    setLoading(true);
    try {
      const page = await listNotifications();
      setItems(page.results);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  async function openOne(item: Notification) {
    if (!item.is_read) {
      // Optimistic: the panel is about to close, and waiting on a round-trip
      // to grey out a row nobody is looking at any more helps nobody.
      setItems((current) =>
        current.map((entry) => (entry.id === item.id ? { ...entry, is_read: true } : entry)),
      );
      setUnread((current) => Math.max(0, current - 1));
      // The optimistic decrement above assumed success. Re-read on failure so
      // the badge does not sit one lower than the truth until the next
      // navigation happens to correct it.
      await markRead(item.id).catch(() => void resync());
    }
    setOpen(false);
  }

  async function clearAll() {
    setItems((current) => current.map((entry) => ({ ...entry, is_read: true })));
    setUnread(0);
    await markAllRead().catch(() => void resync());
  }

  if (!isAuthenticated) return null;

  return (
    <div className="relative" ref={panel}>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="relative flex min-h-11 min-w-11 items-center justify-center rounded-pill text-current transition-colors hover:bg-black/5"
      >
        <Bell aria-hidden className="h-5 w-5" />
        {/* The name, as text rather than aria-label: the capped badge beside
            it is decoration, and an aria-label that did not contain "9+"
            failed label-content-name-mismatch (BO-8). */}
        <span className="sr-only">{unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}</span>
        {unread > 0 && (
          <span aria-hidden="true" className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-pill bg-tone-danger px-1 text-caption font-bold text-white">
            {/* Capped, because a badge reading "247" is a number nobody acts on. */}
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-card border border-border bg-white text-ink shadow-dropdown"
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-1.5">
            <h2 className="text-small font-semibold">Notifications</h2>
            {items.some((item) => !item.is_read) && (
              <button
                type="button"
                onClick={clearAll}
                className="flex min-h-11 items-center gap-1 rounded-input px-2 text-caption font-medium text-action hover:bg-canvas"
              >
                <CheckCheck aria-hidden className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>

          {loading ? (
            <p role="status" className="py-10 text-center">
              <Loader2 aria-hidden className="mx-auto h-5 w-5 animate-spin text-body" />
              <span className="sr-only">Loading</span>
            </p>
          ) : items.length === 0 ? (
            <p className="px-4 py-10 text-center text-small text-body">Nothing yet.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-border overflow-y-auto">
              {items.map((item) => {
                const body = (
                  <>
                    <p
                      className={cn(
                        "text-small",
                        item.is_read ? "text-body" : "font-semibold text-ink",
                      )}
                    >
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-caption text-body">{item.message}</p>
                    <p className="mt-1 text-caption text-label">
                      {new Date(item.created_at).toLocaleString("en-NG", {
                        day: "numeric",
                        month: "short",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                  </>
                );

                return (
                  <li key={item.id} className={cn(!item.is_read && "bg-tone-success-bg/40")}>
                    {/* A link when there is somewhere to go, a button when
                        there is not — rather than an anchor to nowhere, which
                        a keyboard user cannot tell is inert. */}
                    {item.link ? (
                      <Link
                        href={resolveLink(item.link)}
                        onClick={() => void openOne(item)}
                        className="block px-4 py-3 hover:bg-canvas"
                      >
                        {body}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void openOne(item)}
                        className="block w-full px-4 py-3 text-left hover:bg-canvas"
                      >
                        {body}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
