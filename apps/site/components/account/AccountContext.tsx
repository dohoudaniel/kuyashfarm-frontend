"use client";

/**
 * What the whole customer area needs to know at once: the orders waiting for
 * payment. The sidebar badge, the phone tab badge and Home's reminder all read
 * this one request instead of asking three times.
 *
 * It is asked again on every move inside the area, because paying (or a
 * payment landing) changes the answer and the shell outlives the page.
 */

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";

import { listOrders } from "@kuyash/api/orders";
import type { OrderSummary } from "@kuyash/api/types";

import { isWaitingForPayment } from "./waiting";

interface AccountArea {
  /** Null until the first answer, and when it could not be had. */
  waiting: OrderSummary[] | null;
  refresh: () => void;
}

const AccountAreaContext = createContext<AccountArea>({ waiting: null, refresh: () => {} });

export function AccountAreaProvider({ signedIn, children }: { signedIn: boolean; children: React.ReactNode }) {
  const pathname = usePathname();
  const [waiting, setWaiting] = useState<OrderSummary[] | null>(null);
  const [asked, setAsked] = useState(0);

  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    listOrders(1, ["PENDING"])
      .then((page) => {
        if (!cancelled) setWaiting(page.results.filter(isWaitingForPayment));
      })
      .catch(() => {
        // A badge is not worth an error on every page; Orders says it properly.
        if (!cancelled) setWaiting(null);
      });
    return () => {
      cancelled = true;
    };
  }, [signedIn, pathname, asked]);

  const refresh = useCallback(() => setAsked((n) => n + 1), []);

  return <AccountAreaContext.Provider value={{ waiting, refresh }}>{children}</AccountAreaContext.Provider>;
}

export function useAccountArea(): AccountArea {
  return useContext(AccountAreaContext);
}

/**
 * True inside the account shell. A customer-area page also renders signed
 * out, under the public header, and needs room for it there.
 */
export const InShell = createContext(false);

/** "Orders, 2 waiting for payment": the link's whole name, badge included. */
export function ordersLinkName(label: string, waitingCount: number): string {
  return waitingCount > 0 ? `${label}, ${waitingCount} waiting for payment` : label;
}
