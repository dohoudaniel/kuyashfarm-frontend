"use client";

/**
 * The numbers on the rail (spec 23 SA-7, approved): orders to pack, stock
 * running low, applications to review. Each is asked for only with the
 * ability its screen needs, so staff never send a request the API refuses.
 *
 * A count that fails to load is left out rather than shown as 0: "0 to pack"
 * is a claim, and a wrong one sends the packers home.
 */

import { useEffect, useState } from "react";

import { getOrderCounts, listInventory, listStaffApplications } from "@kuyash/api/admin";
import type { Ability } from "@kuyash/auth/abilities";

/** A count and what it counts, by screen path. */
export type NavCounts = Partial<Record<string, { count: number; meaning: string }>>;

/** Orders confirmed and not yet packed: the packing queue. */
export const TO_PACK = ["CONFIRMED", "PROCESSING"] as const;

export function useNavCounts(can: (ability: Ability) => boolean, refreshKey: string): NavCounts {
  const [counts, setCounts] = useState<NavCounts>({});
  const seesOrders = can("orders.view");
  const seesStock = can("inventory.manage");
  const seesApplications = can("applications.review");

  useEffect(() => {
    let current = true;
    // A thunk, so a call that throws before it returns a promise is still a
    // missing count rather than a broken shell.
    const settle = <T,>(work: () => Promise<T>) =>
      Promise.resolve()
        .then(work)
        .then((value) => value ?? null, () => null);

    void Promise.all([
      seesOrders ? settle(() => getOrderCounts()) : null,
      seesStock ? settle(() => listInventory({ low_stock: true })) : null,
      seesApplications ? settle(() => listStaffApplications({ status: "PENDING" })) : null,
    ]).then(([orders, stock, applications]) => {
      if (!current) return;
      const next: NavCounts = {};
      if (orders?.by_status) {
        const count = TO_PACK.reduce((sum, status) => sum + (orders.by_status[status] ?? 0), 0);
        next["/orders"] = { count, meaning: `${count} to pack` };
      }
      if (typeof stock?.count === "number") next["/inventory"] = { count: stock.count, meaning: `${stock.count} running low` };
      if (typeof applications?.count === "number") {
        next["/applications"] = { count: applications.count, meaning: `${applications.count} to review` };
      }
      setCounts(next);
    });

    return () => {
      current = false;
    };
  }, [seesOrders, seesStock, seesApplications, refreshKey]);

  return counts;
}
