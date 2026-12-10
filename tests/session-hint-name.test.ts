import { afterEach, describe, expect, it, vi } from "vitest";

import { hasSessionHint, sessionHintCookieName } from "@/lib/api/client";

/**
 * The signed-in hint's cookie name follows the environment.
 *
 * Staging's API is staging.api.kuyashfarm.com (owner decision, 10 December
 * 2026), so its hint is shared across kuyashfarm.com — where production's site
 * would read it too. Staging therefore names it `kuyash_session_staging`
 * (backend `SESSION_HINT_COOKIE_NAME`), and the staging site must read that
 * name and ignore production's.
 */

const clear = (name: string) => {
  document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
};

afterEach(() => {
  vi.unstubAllEnvs();
  clear("kuyash_session");
  clear("kuyash_session_staging");
});

describe("the session hint's name", () => {
  it("is kuyash_session unless configured", () => {
    vi.stubEnv("NEXT_PUBLIC_SESSION_HINT_COOKIE", "");
    expect(sessionHintCookieName()).toBe("kuyash_session");

    document.cookie = "kuyash_session=1";
    expect(hasSessionHint()).toBe(true);
  });

  it("reads the configured name, and not production's", () => {
    vi.stubEnv("NEXT_PUBLIC_SESSION_HINT_COOKIE", "kuyash_session_staging");

    document.cookie = "kuyash_session=1";
    expect(hasSessionHint()).toBe(false);

    document.cookie = "kuyash_session_staging=1";
    expect(hasSessionHint()).toBe(true);
  });

  it("falls back to the default for a name the server would refuse", () => {
    vi.stubEnv("NEXT_PUBLIC_SESSION_HINT_COOKIE", "bad name;x");
    expect(sessionHintCookieName()).toBe("kuyash_session");
  });
});
