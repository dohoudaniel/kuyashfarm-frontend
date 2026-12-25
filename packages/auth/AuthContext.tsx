"use client";

/**
 * Session state.
 *
 * Rewritten. The previous version mirrored the API user into
 * `localStorage.user` "for backward compatibility", and the rest of the app
 * read identity from there rather than from React. That mirror is what made
 * `AuthModal` able to fabricate a session — write the object, and every
 * `getCurrentUser()` in the codebase believed it (audit §3.1).
 *
 * There is now exactly one source of truth: this context, populated from
 * `/auth/me/`. Nothing about identity is written to browser storage.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { apiClient, hasSessionHint, isPassingFailure } from "@kuyash/api/client";
import * as authApi from "@kuyash/api/auth";
import { clearCartSessionId, mergeCart } from "@kuyash/api/cart";
import type { User } from "@kuyash/api/types";
import { reloadPage } from "./reload";
import { SignOutNotice } from "./SignOutNotice";

/**
 * What a password sign-in produced.
 *
 * A discriminated union rather than an optional field, so a caller cannot read
 * `user` without first establishing that there is one — which is exactly the
 * mistake that would sign somebody in without their second factor.
 */
export type LoginOutcome =
  | { twoFactorRequired: false; user: User }
  | { twoFactorRequired: true; challengeToken: string };

interface AuthContextValue {
  user: User | null;
  /** True until it is known whether anybody is signed in. */
  isLoading: boolean;
  /**
   * Still loading because the API could not say whether this session is good
   * (busy, faulty or unreachable). It is asked again until it can.
   */
  sessionUnconfirmed: boolean;
  /** Ask again now, for a "Try again" button. */
  checkSession: () => Promise<void>;
  isAuthenticated: boolean;
  /** Server-computed entitlement. Never inferred from account_type here. */
  getsBulkPricing: boolean;
  isBackOffice: boolean;
  /**
   * Sign in with a password. Resolves to `twoFactorRequired: true` when the
   * account has a second factor — nobody is signed in at that point.
   */
  login: (email: string, password: string) => Promise<LoginOutcome>;
  /** Finish a sign-in that stopped for a second factor. */
  completeTwoFactor: (challengeToken: string, code: string) => Promise<User>;
  /**
   * Confirm an email address from a link, and adopt the session that comes
   * back with it. Resolves to `false` when the link had already been used, in
   * which case the address is verified but nobody was signed in.
   */
  completeEmailVerification: (uid: string, token: string, newPassword?: string) => Promise<boolean>;
  /** Sign in with a Google authorization code. Same two outcomes as `login`. */
  signInWithGoogle: (code: string, redirectUri: string) => Promise<LoginOutcome>;
  /** Resolves when the request is accepted. Does not sign in — see below. */
  register: (input: authApi.RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  updateProfile: (input: { full_name?: string; phone?: string }) => Promise<User>;
  /**
   * Replace or remove the profile photograph.
   *
   * Both live here rather than in the page because the avatar is rendered in
   * the navbar too, and a page that owned this state would leave the header
   * showing the previous photograph until the next full page load.
   */
  setAvatar: (file: File) => Promise<User>;
  clearAvatar: () => Promise<User>;
}

/** How long to wait before asking about an unconfirmed session again. */
const CHECK_AGAIN_MS = [5_000, 10_000, 30_000];

/** How long to wait before telling the server again that somebody signed out. */
const SIGN_OUT_AGAIN_MS = 15_000;

/**
 * A note that somebody signed out and the server may not know yet, kept so
 * the next page finishes the job rather than signing them back in (A4
 * AUTH-19). It says nothing about who. Without storage there is no note.
 */
const SIGNING_OUT = "kuyash_signing_out";
const signingOut = {
  note() {
    try {
      localStorage.setItem(SIGNING_OUT, "1");
    } catch {
      /* storage is off */
    }
  },
  clear() {
    try {
      localStorage.removeItem(SIGNING_OUT);
    } catch {
      /* storage is off */
    }
  },
  noted(withoutStorage: boolean): boolean {
    try {
      return localStorage.getItem(SIGNING_OUT) === "1";
    } catch {
      return withoutStorage;
    }
  },
};

/** Where an app's tabs tell each other who signed in or out: `{ userId }`, null for out. */
const SESSION_CHANNEL = "kuyash-session";

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/**
 * Carry an anonymous basket into the signed-in account.
 *
 * Called on sign-in and when a session is restored on page load. Best-effort:
 * a failed merge must never block signing in. Afterwards the guest session id
 * has done its job; leaving it in localStorage would let the next guest on
 * this browser, after a sign-out, inherit this visitor's basket.
 */
async function mergeGuestBasket(): Promise<void> {
  try {
    await mergeCart();
    clearCartSessionId();
  } catch {
    /* the basket merge is best-effort */
  }
}

export const AuthProvider: React.FC<{
  children: React.ReactNode;
  /**
   * Run after signing out, for state the app keeps outside this provider.
   * The site clears the saved products here (SA-1: the store is the site's,
   * not this package's).
   */
  onSignOut?: () => void;
}> = ({ children, onSignOut }) => {
  // Held in a ref so `logout` keeps one identity whatever the parent passes.
  const onSignOutRef = useRef(onSignOut);
  useEffect(() => {
    onSignOutRef.current = onSignOut;
  }, [onSignOut]);

  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionUnconfirmed, setSessionUnconfirmed] = useState(false);
  /** Signed out here, but the server has not heard. */
  const [signOutUnfinished, setSignOutUnfinished] = useState(false);
  const bootstrapped = useRef(false);
  /** Goes up when a look at the session starts or stops mattering. */
  const look = useRef(0);
  const gone = useRef(false);
  const again = useRef<{ timer?: ReturnType<typeof setTimeout>; tries: number }>({ tries: 0 });

  /** The session is known, one way or the other: stop looking. */
  const settle = useCallback((known: User | null) => {
    look.current += 1;
    clearTimeout(again.current.timer);
    again.current = { tries: 0 };
    setUser(known);
    setSessionUnconfirmed(false);
    setIsLoading(false);
  }, []);

  const channel = useRef<BroadcastChannel | null>(null);
  const announce = useCallback((userId: string | null) => channel.current?.postMessage({ userId }), []);

  // Every tab of this app shares one session, so a change in one is a change
  // in all (A4 AUTH-18). A tab where nobody is signed in is left alone.
  const shown = useRef<string | null>(null);
  useEffect(() => {
    shown.current = user?.id ?? null;
    apiClient.setSessionUser(shown.current);
  }, [user]);
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const tabs = new BroadcastChannel(SESSION_CHANNEL);
    channel.current = tabs;
    tabs.onmessage = (event: MessageEvent<{ userId: string | null }>) => {
      const { userId } = event.data;
      if (!shown.current || userId === shown.current) return;
      if (userId) {
        reloadPage();
        return;
      }
      apiClient.setAccessToken(null);
      settle(null);
      onSignOutRef.current?.();
    };
    return () => {
      channel.current = null;
      tabs.close();
    };
  }, [settle]);

  /** Tell the server; a failure it may get over is said and left to be tried again. */
  const finishSignOut = useCallback(async () => {
    try {
      await authApi.logout();
    } catch (error) {
      if (isPassingFailure(error)) {
        setSignOutUnfinished(true);
        return;
      }
      // Refused: there is no session left to end.
    }
    signingOut.clear();
    setSignOutUnfinished(false);
  }, []);

  /** The newest `checkSession`, for its own timer to call. */
  const checkSessionRef = useRef<() => Promise<void>>(async () => {});

  /**
   * Restore the session on load.
   *
   * The access token lives in memory only, so a page refresh starts with
   * nothing. The HttpOnly refresh cookie is what proves we are still signed
   * in; `/auth/me/` triggers the client's silent refresh and returns the user
   * if that cookie is still good.
   *
   * If the API cannot say, this is not "signed out" (A4 AUTH-4): the page
   * stays as it is while loading, says so, and asks again.
   */
  const checkSession = useCallback(async () => {
    // Most visitors are not signed in, and for them this whole exchange was
    // two guaranteed 401s — `/auth/me/`, then the silent `/auth/refresh/` it
    // provokes — before the page could do anything useful. The server sets a
    // readable `kuyash_session` cookie beside the HttpOnly refresh cookie so
    // that question can be answered locally; see `hasSessionHint`.
    //
    // Only an optimisation, and only in the safe direction: a false negative
    // costs a signed-in visitor nothing, because the first 401 from any real
    // request still runs the normal refresh path. Nothing is authorised on the
    // strength of this cookie.
    if (!hasSessionHint()) {
      signingOut.clear();
      settle(null);
      return;
    }

    // Signing out had not reached the server when the last page closed: that
    // is finished, not undone (A4 AUTH-19).
    if (signingOut.noted(false)) {
      settle(null);
      await finishSignOut();
      return;
    }

    clearTimeout(again.current.timer);
    const mine = (look.current += 1);
    try {
      const restored = await authApi.getCurrentUser();
      // A basket filled before the session came back (an Add tapped while the
      // refresh was still in flight) went in as a guest. Fold it in before
      // announcing the user, exactly as sign-in does (OI-3).
      await mergeGuestBasket();
      if (mine === look.current) settle(restored);
    } catch (error) {
      if (gone.current || mine !== look.current) return;
      if (!isPassingFailure(error)) {
        settle(null);
        return;
      }
      setSessionUnconfirmed(true);
      const wait = CHECK_AGAIN_MS[Math.min(again.current.tries, CHECK_AGAIN_MS.length - 1)];
      again.current.tries += 1;
      again.current.timer = setTimeout(() => void checkSessionRef.current(), wait);
    }
  }, [finishSignOut, settle]);
  useEffect(() => {
    checkSessionRef.current = checkSession;
  }, [checkSession]);

  const retrySignOut = useCallback(() => {
    // Somebody has signed in since, here or in another tab: theirs stays.
    if (signingOut.noted(true)) void finishSignOut();
    else setSignOutUnfinished(false);
  }, [finishSignOut]);

  useEffect(() => {
    if (!signOutUnfinished) return;
    const timer = setInterval(retrySignOut, SIGN_OUT_AGAIN_MS);
    window.addEventListener("online", retrySignOut);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", retrySignOut);
    };
  }, [signOutUnfinished, retrySignOut]);

  useEffect(() => {
    if (bootstrapped.current) return;
    bootstrapped.current = true;

    // When a refresh finally fails, drop the session rather than leaving a
    // stale user on screen with a dead token.
    apiClient.setUnauthenticatedHandler(() => setUser(null));
    apiClient.setOtherUserHandler(reloadPage);
    // Only the browser can say whether anybody is signed in (a cookie), so the
    // first answer has to come after the page is shown.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void checkSession();

    return () => {
      apiClient.setUnauthenticatedHandler(null);
      apiClient.setOtherUserHandler(null);
    };
  }, [checkSession]);

  // Nobody is waiting for the answer once the page has gone.
  useEffect(() => {
    const waiting = again;
    gone.current = false;
    return () => {
      gone.current = true;
      clearTimeout(waiting.current.timer);
    };
  }, []);

  const afterSignIn = useCallback(async (signedIn: User) => {
    // Merge first, then announce the sign-in. The Navbar reloads the cart the
    // moment `isAuthenticated` turns true; announcing before the merge let
    // that load fetch the account's pre-merge basket, and nothing fetched
    // again afterwards, so a customer who had just signed in saw an empty
    // cart (OI-1). The access token is already on the client, so the merge
    // does not need React state to be updated first.
    signingOut.clear();
    setSignOutUnfinished(false);
    await mergeGuestBasket();
    settle(signedIn);
    announce(signedIn.id);
  }, [announce, settle]);

  /**
   * Sign in with a password.
   *
   * Returns `{ twoFactorRequired: true, challengeToken }` when the account has
   * a second factor, and nobody is signed in at that point — no tokens have
   * been issued. The caller collects a code and calls `completeTwoFactor`.
   *
   * Modelled as a return value rather than a thrown error because needing a
   * second factor is a successful outcome, not a failure, and callers that
   * treat it as one show "sign-in failed" to somebody whose password was right.
   */
  const login = useCallback(
    async (email: string, password: string): Promise<LoginOutcome> => {
      const result = await authApi.login(email, password);

      if (result.two_factor_required) {
        return { twoFactorRequired: true, challengeToken: result.challenge_token };
      }

      await afterSignIn(result.user);
      return { twoFactorRequired: false, user: result.user };
    },
    [afterSignIn],
  );

  /**
   * Sign in with Google.
   *
   * Goes through `afterSignIn` exactly as a password sign-in does, so the
   * basket merge and the profile load are not quietly skipped for social
   * users — and the second factor is honoured identically.
   */
  const signInWithGoogle = useCallback(
    async (code: string, redirectUri: string): Promise<LoginOutcome> => {
      const result = await authApi.signInWithGoogle(code, redirectUri);

      if (result.two_factor_required) {
        return { twoFactorRequired: true, challengeToken: result.challenge_token };
      }

      await afterSignIn(result.user);
      return { twoFactorRequired: false, user: result.user };
    },
    [afterSignIn],
  );

  /** Finish a sign-in that stopped for a second factor. */
  const completeTwoFactor = useCallback(
    async (challengeToken: string, code: string) => {
      const { user: signedIn } = await authApi.completeTwoFactorLogin(challengeToken, code);
      await afterSignIn(signedIn);
      return signedIn;
    },
    [afterSignIn],
  );

  /**
   * Confirm an email address and sign the person in.
   *
   * Routed through `afterSignIn` for the same reason Google sign-in is: this
   * is a real sign-in, so the anonymous basket has to be merged and the guest
   * cart session cleared. Skipping it would sign somebody in and silently drop
   * whatever they had put in their basket before verifying.
   *
   * Returns false for an already-used link — verification still succeeded, but
   * no session was issued and the page must not claim the visitor is signed in.
   */
  const completeEmailVerification = useCallback(
    async (uid: string, token: string, newPassword?: string) => {
      const { user: verified, access_token } = await authApi.verifyEmail(uid, token, newPassword);

      if (!access_token) return false;

      await afterSignIn(verified);
      return true;
    },
    [afterSignIn],
  );

  /**
   * Create an account. Deliberately does not sign the user in.
   *
   * The API returns no tokens, because a signed-in response would reveal that
   * the address was new — the whole point of the endpoint answering identically
   * either way. The caller shows "check your email" and sends them to sign in
   * once they have followed the link.
   */
  const register = useCallback(async (input: authApi.RegisterInput) => {
    await authApi.register(input);
  }, []);

  const logout = useCallback(async () => {
    // Always clear locally, even if the server call fails. The server is told
    // until it has heard, and `SignOutNotice` says so meanwhile.
    signingOut.note();
    await finishSignOut();
    settle(null);
    announce(null);
    // One person's saved products must not survive into the next session on
    // a shared device: the app clears what it keeps (the site's wishlist).
    onSignOutRef.current?.();
  }, [announce, finishSignOut, settle]);

  const refresh = useCallback(async () => {
    try {
      settle(await authApi.getCurrentUser());
    } catch (error) {
      // Only the API can say a session is over; a busy one has not said it.
      if (!isPassingFailure(error)) settle(null);
    }
  }, [settle]);

  const updateProfile = useCallback(async (input: { full_name?: string; phone?: string }) => {
    const updated = await authApi.updateProfile(input);
    setUser(updated);
    return updated;
  }, []);

  const setAvatar = useCallback(async (file: File) => {
    const updated = await authApi.uploadAvatar(file);
    setUser(updated);
    return updated;
  }, []);

  const clearAvatar = useCallback(async () => {
    const updated = await authApi.removeAvatar();
    setUser(updated);
    return updated;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      sessionUnconfirmed,
      checkSession,
      isAuthenticated: user !== null,
      getsBulkPricing: user?.gets_bulk_pricing ?? false,
      isBackOffice: user?.is_back_office ?? false,
      completeTwoFactor,
      completeEmailVerification,
      signInWithGoogle,
      login,
      register,
      logout,
      refresh,
      updateProfile,
      setAvatar,
      clearAvatar,
    }),
    [
      user,
      isLoading,
      sessionUnconfirmed,
      checkSession,
      login,
      completeTwoFactor,
      completeEmailVerification,
      signInWithGoogle,
      register,
      logout,
      refresh,
      updateProfile,
      setAvatar,
      clearAvatar,
    ],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      {signOutUnfinished && <SignOutNotice onRetry={retrySignOut} />}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}

export default AuthContext;
