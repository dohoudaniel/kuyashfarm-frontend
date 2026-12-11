import { expect, type APIResponse, type Page } from "@playwright/test";

import { AUDIT_API_URL } from "./stack";

/**
 * Calls to the API as the person signed in on `page`, the way the apps make them.
 *
 * The apps keep the access token in memory and send it as a Bearer header;
 * only the refresh cookie is stored. So a call takes a fresh token from
 * `/auth/refresh/` first, through the page's own cookie jar. Refresh tokens
 * rotate: the page's next refresh uses the cookie this one set.
 */
export async function accessToken(page: Page): Promise<string> {
  const refresh = await page.request.post(`${AUDIT_API_URL}/auth/refresh/`);
  expect(refresh.ok(), "refresh").toBe(true);
  return ((await refresh.json()) as { data: { access_token: string } }).data.access_token;
}

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

/** One call as the person signed in on `page`. */
export async function call(page: Page, method: Method, path: string, data?: object): Promise<APIResponse> {
  const headers = { Authorization: `Bearer ${await accessToken(page)}` };
  return page.request.fetch(`${AUDIT_API_URL}${path}`, { method, headers, data });
}

/** The `data` of a successful GET. */
export async function api<T>(page: Page, path: string): Promise<T> {
  const response = await call(page, "GET", path);
  expect(response.ok(), path).toBe(true);
  return ((await response.json()) as { data: T }).data;
}
