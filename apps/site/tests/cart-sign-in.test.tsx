/**
 * The basket a customer sees right after signing in, or right after adding.
 *
 * Both tests pin down a race the e2e suite only caught intermittently
 * (`e2e/signed-in.spec.ts`: the badge read "Cart, empty" after sign-in, and
 * after an add). Each one controls exactly when each request settles, so the
 * losing order happens every time instead of one run in three.
 */

import { act, render } from "@testing-library/react";
import { useEffect } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Cart, User } from "@kuyash/api/types";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

function cartWith(count: number): Cart {
  return {
    id: "cart-1",
    items: [],
    item_count: count,
    subtotal: count ? "1500.00" : "0.00",
    updated_at: "2026-12-06T00:00:00Z",
  };
}

const cartApi = vi.hoisted(() => ({
  getCart: vi.fn(),
  addToCart: vi.fn(),
  updateCartItem: vi.fn(),
  removeCartItem: vi.fn(),
  clearCart: vi.fn(),
  mergeCart: vi.fn(),
  clearCartSessionId: vi.fn(),
}));
vi.mock("@kuyash/api/cart", () => cartApi);

const authApi = vi.hoisted(() => ({
  login: vi.fn(),
  logout: vi.fn(),
  getCurrentUser: vi.fn(),
}));
vi.mock("@kuyash/api/auth", () => authApi);

const sessionHint = vi.hoisted(() => ({ present: false }));

vi.mock("@kuyash/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@kuyash/api/client")>();
  return {
    ...actual,
    hasSessionHint: () => sessionHint.present,
    apiClient: { ...actual.apiClient, setUnauthenticatedHandler: vi.fn(), setSessionUser: vi.fn(), setOtherUserHandler: vi.fn() },
  };
});

const { useCartStore } = await import("@kuyash/site-kit/store/useCartStore");
const { AuthProvider, useAuth } = await import("@kuyash/auth/AuthContext");

beforeEach(() => {
  sessionHint.present = false;
  useCartStore.getState().reset();
  for (const fn of [...Object.values(cartApi), ...Object.values(authApi)]) fn.mockReset();
});

describe("the cart store", () => {
  it("does not let a load that started before an add overwrite the add", async () => {
    const staleLoad = deferred<Cart>();
    cartApi.getCart.mockReturnValueOnce(staleLoad.promise);
    cartApi.addToCart.mockResolvedValueOnce(cartWith(1));

    // A load is in flight (the one fired when the page learnt who is signed in)…
    const loading = useCartStore.getState().load();
    // …the customer clicks Add, and the server answers with one item…
    await useCartStore.getState().add("tomatoes");
    // …then the older load lands, carrying the basket from before the add.
    staleLoad.resolve(cartWith(0));
    await loading;

    expect(useCartStore.getState().itemCount()).toBe(1);
  });
});

describe("signing in", () => {
  it("merges the guest basket before the app treats the visitor as signed in", async () => {
    const user = { id: "u1", email: "c@example.com" } as User;
    authApi.login.mockResolvedValue({ two_factor_required: false, user, access_token: "t" });

    const merge = deferred<Cart | null>();
    let merged = false;
    cartApi.mergeCart.mockImplementation(() =>
      merge.promise.then((cart) => {
        merged = true;
        return cart;
      }),
    );

    // The Navbar reloads the cart the moment `isAuthenticated` turns true. If
    // that happens before the merge has finished, it fetches the account's
    // pre-merge basket, and nothing fetches again afterwards.
    const mergedWhenSignedIn: boolean[] = [];
    let login!: ReturnType<typeof useAuth>["login"];
    function Probe() {
      const auth = useAuth();
      useEffect(() => {
        login = auth.login;
      }, [auth.login]);
      useEffect(() => {
        if (auth.isAuthenticated) mergedWhenSignedIn.push(merged);
      }, [auth.isAuthenticated]);
      return null;
    }

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    let signingIn!: Promise<unknown>;
    await act(async () => {
      signingIn = login("c@example.com", "pw");
    });
    await act(async () => {
      merge.resolve(cartWith(1));
      await signingIn;
    });

    expect(mergedWhenSignedIn).toEqual([true]);
  });
});

describe("restoring a session on page load", () => {
  it("folds a basket filled before the session came back into the account", async () => {
    // OI-3. After a full page load the access token is gone until the refresh
    // cookie restores it. A customer who taps Add in that window adds as a
    // guest, under a fresh X-Cart-Session. Only sign-in used to merge that
    // basket, so it was orphaned: the badge said 1, checkout said empty.
    sessionHint.present = true;
    const user = { id: "u1", email: "c@example.com", full_name: "Chidi Nwosu" } as User;
    authApi.getCurrentUser.mockResolvedValue(user);

    const merge = deferred<Cart | null>();
    let merged = false;
    cartApi.mergeCart.mockImplementation(() =>
      merge.promise.then((cart) => {
        merged = true;
        return cart;
      }),
    );

    const mergedWhenSignedIn: boolean[] = [];
    function Probe() {
      const auth = useAuth();
      useEffect(() => {
        if (auth.isAuthenticated) mergedWhenSignedIn.push(merged);
      }, [auth.isAuthenticated]);
      return null;
    }

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    await act(async () => {
      merge.resolve(cartWith(1));
      await merge.promise;
    });
    await act(async () => {});

    expect(cartApi.mergeCart).toHaveBeenCalledTimes(1);
    expect(mergedWhenSignedIn).toEqual([true]);
  });
});
