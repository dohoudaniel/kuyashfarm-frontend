/**
 * Authentication.
 *
 * Payloads match the server exactly. The previous version sent `name` where
 * the API expects `full_name`, omitted the required `password_confirm`, and
 * used PUT where the API offers PATCH — on top of the missing trailing slashes
 * that made every one of these calls a 500.
 */

import { apiClient } from "./client";
import type { Address, AuthResult, User } from "./types";

export interface RegisterInput {
  email: string;
  password: string;
  password_confirm: string;
  full_name?: string;
  phone?: string;
  /** Must be true. The server records the versions in force (F9). */
  accept_terms: boolean;
  /**
   * The page to return to after verifying (spec 17, NV-4): a path on this
   * site, carried on the emailed link. Never stored by the API.
   */
  next?: string;
}

/**
 * Create an account.
 *
 * Returns nothing and does **not** sign you in. The API answers identically
 * whether or not the address was already registered — telling them apart would
 * turn signup into an account-enumeration oracle, which is exactly what login
 * and password reset already go out of their way to avoid. The next step is
 * always the same: open the emailed link, then sign in.
 */
export async function register(input: RegisterInput): Promise<void> {
  await apiClient.post<null>("/auth/register/", { ...input });
}

/**
 * Sign in with a password.
 *
 * Returns one of two shapes, and the caller has to handle both:
 *
 *  * `two_factor_required: false` — the normal case, with tokens.
 *  * `two_factor_required: true` — no tokens, just a five-minute
 *    `challenge_token`. Pass it to `completeTwoFactorLogin` with a code.
 *
 * The absence of tokens in the second case is the whole point. Issuing a
 * working access token and *then* asking for the code would make the second
 * factor decorative, because the token already opens everything.
 */
export async function login(email: string, password: string): Promise<LoginResult> {
  const result = await apiClient.post<LoginResult>("/auth/login/", { email, password });

  if (!result.two_factor_required) {
    apiClient.setAccessToken(result.access_token);
  }
  return result;
}

/**
 * Sign out.
 *
 * The server blacklists the refresh token, so it is genuinely dead afterwards.
 * The prototype deleted a localStorage key and left the JWT valid.
 */
export async function logout(): Promise<void> {
  try {
    await apiClient.post<null>("/auth/logout/");
  } finally {
    apiClient.setAccessToken(null);
  }
}

/**
 * Everything the shop holds about you, as JSON (F3). Shown to the user as a
 * file to save; the shape is documented by the API, not relied on here.
 */
export function exportMyData(): Promise<Record<string, unknown>> {
  return apiClient.get<Record<string, unknown>>("/auth/me/export/");
}

/**
 * Delete your account (F3). Confirm with the password, or with the account's
 * email address when it signs in with Google only. The server signs you out
 * everywhere and clears the refresh cookie; this clears the access token.
 */
export async function deleteMyAccount(input: {
  password?: string;
  confirm_email?: string;
}): Promise<void> {
  await apiClient.post<null>("/auth/me/delete/", input);
  apiClient.setAccessToken(null);
}

export async function getCurrentUser(): Promise<User> {
  await apiClient.resume();
  return apiClient.get<User>("/auth/me/");
}

export function updateProfile(input: { full_name?: string; phone?: string }): Promise<User> {
  return apiClient.patch<User>("/auth/me/", { ...input });
}

/**
 * Replace the profile photograph.
 *
 * PUT rather than POST: there is exactly one, so sending it twice has to leave
 * one — which matters on a mobile connection, where a dropped response is not
 * the same thing as a failed upload.
 *
 * Returns the whole user rather than just the URL, so the auth context can be
 * refreshed from the response instead of following it with a second `/me/`.
 */
export function uploadAvatar(file: File): Promise<User> {
  const form = new FormData();
  form.append("file", file);
  return apiClient.sendForm<User>("/auth/me/avatar/", form, { method: "PUT" });
}

/** Remove it, falling the account back to initials. Idempotent. */
export function removeAvatar(): Promise<User> {
  return apiClient.delete<User>("/auth/me/avatar/");
}

export async function changePassword(input: {
  current_password: string;
  new_password: string;
  new_password_confirm: string;
}): Promise<void> {
  // The server signs out every other session (B1) and returns a fresh token
  // for this one, with a new refresh cookie. Adopt it straight away.
  const result = await apiClient.post<{ access_token: string } | null>("/auth/change-password/", {
    ...input,
  });
  if (result?.access_token) apiClient.setAccessToken(result.access_token);
}

/**
 * End every other session without changing the password (owner, 15 December
 * 2026). The server revokes every refresh token, emails the owner, and returns
 * a fresh token for this device, with a new refresh cookie. Adopt it.
 */
export async function signOutEverywhere(): Promise<void> {
  const result = await apiClient.post<{ access_token: string } | null>("/auth/sign-out-everywhere/");
  if (result?.access_token) apiClient.setAccessToken(result.access_token);
}

/**
 * The result of following a verification link.
 *
 * `access_token` is null when the address was already verified — a replayed
 * link. The server mints a session only on the first successful use, so this
 * is the one case where verification succeeds without signing anyone in.
 */
export interface VerifyEmailResult {
  user: User;
  access_token: string | null;
}

/**
 * Confirm an address and, on the first use of the link, adopt the session the
 * server issued with it.
 *
 * Setting the token here rather than in the caller keeps it beside `login` and
 * `completeTwoFactorLogin`, which is the only place in this module that knows
 * a response can carry a credential.
 *
 * In a browser other than the one that signed up, the API refuses with the
 * code `password_required`: the link proves the mailbox, not who typed the
 * password (audit A4, AUTH-1). Ask for one and call again with it.
 */
export async function verifyEmail(
  uid: string,
  token: string,
  newPassword?: string,
): Promise<VerifyEmailResult> {
  const result = await apiClient.post<VerifyEmailResult>("/auth/verify-email/", {
    uid,
    token,
    ...(newPassword && { new_password: newPassword }),
  });

  if (result.access_token) {
    apiClient.setAccessToken(result.access_token);
  }
  return result;
}

/**
 * Ask for another verification link. Signed out, pass the address: an
 * unverified account cannot sign in, so there is no session to name it.
 * `next`, a path on this site, rides on the new link (spec 17, NV-5); the
 * caller checks it with `safeNext` first, and the API checks it again.
 */
export function resendVerification(email?: string, next?: string): Promise<null> {
  return apiClient.post<null>("/auth/resend-verification/", {
    ...(email && { email }),
    ...(next && { next }),
  });
}

export function requestPasswordReset(email: string): Promise<null> {
  return apiClient.post<null>("/auth/password-reset/", { email });
}

export function confirmPasswordReset(input: {
  uid: string;
  token: string;
  new_password: string;
  new_password_confirm: string;
}): Promise<null> {
  return apiClient.post<null>("/auth/password-reset/confirm/", { ...input });
}

// ── Saved addresses ─────────────────────────────────────────────────────────
export function listAddresses(): Promise<{ results: Address[]; count: number }> {
  return apiClient.get("/auth/addresses/");
}

export function createAddress(input: Omit<Address, "id" | "created_at">): Promise<Address> {
  return apiClient.post<Address>("/auth/addresses/", { ...input });
}

export function updateAddress(id: string, input: Partial<Address>): Promise<Address> {
  return apiClient.patch<Address>(`/auth/addresses/${id}/`, { ...input });
}

export function deleteAddress(id: string): Promise<null> {
  return apiClient.delete<null>(`/auth/addresses/${id}/`);
}

// ─────────────────────────────────────────────────────────────────────────────
// Back-office invitations and two-factor authentication
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Turn an emailed invitation into a back-office account.
 *
 * Public on purpose: the invitee has no account yet, which is the point.
 * Accepting does **not** sign them in — signing in is a separate throttled
 * step, and for an account this privileged one that goes through 2FA.
 *
 * `full_name` and `password` are omitted when the invitee already has an
 * account and is signed in; the invitation then only changes their role.
 */
/**
 * Exchange a Google authorization code for a session.
 *
 * A *code*, not an ID token: the exchange happens server-side with the client
 * secret, so nothing the browser holds can be replayed against Google on its
 * own. `redirectUri` must match the one the code was issued for — Google
 * enforces that, which is what stops a code intercepted on one site being
 * redeemed from another.
 *
 * Returns the same two shapes as `login`: a second factor still applies.
 * Skipping it for social sign-in would make enrolling in 2FA strictly worse
 * than not, because the account would look protected while a whole path
 * around it existed.
 */
export async function signInWithGoogle(
  code: string,
  redirectUri: string,
): Promise<LoginResult> {
  const result = await apiClient.post<LoginResult>("/auth/social/google/", {
    code,
    redirect_uri: redirectUri,
  });

  if (!result.two_factor_required) {
    apiClient.setAccessToken(result.access_token);
  }
  return result;
}

export type LoginResult =
  | ({ two_factor_required: false } & AuthResult)
  | { two_factor_required: true; challenge_token: string };

export function acceptInvitation(input: {
  token: string;
  full_name?: string;
  password?: string;
}): Promise<User> {
  return apiClient.post<User>("/auth/invitations/accept/", input);
}

export interface TwoFactorStatus {
  enabled: boolean;
  method: string | null;
  confirmed_at: string | null;
  recovery_codes_remaining: number;
  /** True for back-office accounts, which are the ones worth protecting hardest. */
  recommended: boolean;
  /** True when back-office rights need it and it is not optional (launch checklist C). */
  required: boolean;
  /** False for an account that only signs in with Google. */
  has_password: boolean;
}

export function getTwoFactorStatus(): Promise<TwoFactorStatus> {
  return apiClient.get<TwoFactorStatus>("/auth/2fa/");
}

export interface TwoFactorEnrolment {
  /** For a password manager that cannot scan a QR code. */
  secret: string;
  otpauth_uri: string;
  /** A data-URI PNG, so nothing external is fetched to render it. */
  qr_code: string;
}

/**
 * Begin enrolment. Two-factor is **not** on until `confirmTwoFactor` succeeds —
 * switching it on here would lock people out at their next sign-in with a
 * secret they never successfully scanned.
 *
 * Needs the password: whoever turns this on holds the only way in afterwards.
 * An account without one (`has_password` false) must have signed in within the
 * last ten minutes, or the API refuses with the code `sign_in_again`.
 */
export function beginTwoFactorEnrolment(password = ""): Promise<TwoFactorEnrolment> {
  return apiClient.post<TwoFactorEnrolment>("/auth/2fa/enrol/", { password });
}

/**
 * Confirm with a code from the app, switching two-factor on.
 *
 * Returns the recovery codes **once** — they are stored hashed, so this is the
 * only moment they can be shown. Put them in front of the user.
 *
 * Every other session is signed out. This device gets a fresh token; adopt it.
 */
export async function confirmTwoFactor(code: string): Promise<{ recovery_codes: string[] }> {
  const result = await apiClient.post<{ recovery_codes: string[]; access_token: string }>(
    "/auth/2fa/confirm/",
    { code },
  );
  if (result.access_token) apiClient.setAccessToken(result.access_token);
  return result;
}

/** Requires the password again: a stolen token must not be able to switch 2FA off. */
export function disableTwoFactor(password: string): Promise<null> {
  return apiClient.post<null>("/auth/2fa/disable/", { password });
}

/** Replaces every previous code, so a lost printout stops working. */
export function regenerateRecoveryCodes(password: string): Promise<{ recovery_codes: string[] }> {
  return apiClient.post<{ recovery_codes: string[] }>("/auth/2fa/recovery-codes/", { password });
}

/**
 * Finish a sign-in that stopped for a second factor.
 *
 * Takes a TOTP code *or* a recovery code in the same field: somebody locked
 * out of their phone should not have to find a different screen to say so.
 */
export async function completeTwoFactorLogin(
  challengeToken: string,
  code: string,
): Promise<AuthResult> {
  const result = await apiClient.post<AuthResult>("/auth/login/2fa/", {
    challenge_token: challengeToken,
    code,
  });
  apiClient.setAccessToken(result.access_token);
  return result;
}
