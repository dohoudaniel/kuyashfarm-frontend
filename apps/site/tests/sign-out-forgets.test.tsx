/**
 * A4 FSEC-12: what one person leaves in the browser for the next.
 *
 * Signing out cleared the saved products and nothing else. The products they
 * had looked at, the email of an order placed as a guest and the basket on
 * screen stayed for whoever used the computer next.
 */
import { act, render, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";

import { guestEmailFor, rememberGuestOrder } from "@kuyash/api/guest-order";
import { registrationEmailFor, rememberRegistration } from "@kuyash/api/guest-registration";
import { pendingPayment, rememberPendingPayment } from "@kuyash/api/pending-payment";
import type { Cart } from "@kuyash/api/types";
import { useCartStore } from "@kuyash/site-kit/store/useCartStore";

import { RecentlyViewed } from "@/components/shop/RecentlyViewed";
import { forgetVisitor } from "@/lib/forget-visitor";
import { recentlyViewed, remember } from "@/lib/recently-viewed";
import { useWishlistStore } from "@/lib/store/useWishlistStore";

const TOMATOES = { slug: "tomatoes", name: "Tomatoes", image: null, category: "vegetables" };

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

it("forgets everything that says who was here or what they did", () => {
  remember(TOMATOES);
  rememberGuestOrder("KF-1", "ada@example.com");
  rememberRegistration("AC-1", "ada@example.com");
  rememberPendingPayment("KF-1");
  useCartStore.setState({ cart: { item_count: 2 } as Cart, isLoading: true });
  useWishlistStore.setState({ saved: new Set(["tomatoes"]), loaded: true });

  forgetVisitor();

  expect(recentlyViewed()).toEqual([]);
  expect(guestEmailFor("KF-1")).toBeUndefined();
  expect(registrationEmailFor("AC-1")).toBeUndefined();
  expect(pendingPayment()).toBeNull();
  expect(useCartStore.getState()).toMatchObject({ cart: null, isLoading: false });
  expect(useWishlistStore.getState().saved.size).toBe(0);
  expect(JSON.stringify([{ ...localStorage }, { ...sessionStorage }])).not.toContain("ada@");
});

it("takes the products they looked at off the page that is open", () => {
  remember(TOMATOES);
  render(<RecentlyViewed />);
  expect(screen.getByText("Tomatoes")).toBeTruthy();

  act(() => forgetVisitor());

  expect(screen.queryByText("Tomatoes")).toBeNull();
});
