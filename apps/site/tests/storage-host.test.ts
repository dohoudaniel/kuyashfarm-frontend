import { afterEach, describe, expect, it, vi } from "vitest";

import { contentSecurityPolicy, imagesConfig } from "@kuyash/config/next";

/**
 * Photographs come from the farm's own storage and nobody else's (A4 FSEC-7).
 *
 * Any Supabase project was allowed, and anybody can make one for nothing: the
 * image optimiser would have resized a stranger's pictures at the farm's cost
 * and served them from the farm's address, and `img-src` would have let
 * injected script send data out in a picture's address.
 */

afterEach(() => vi.unstubAllEnvs());

const storage = () =>
  (imagesConfig().remotePatterns ?? [])
    .filter((pattern) => pattern.hostname.includes("supabase"))
    .map((pattern) => ({ protocol: pattern.protocol, hostname: pattern.hostname, pathname: "pathname" in pattern ? pattern.pathname : undefined }));

const imgSrc = () =>
  contentSecurityPolicy()
    .split("; ")
    .find((part) => part.startsWith("img-src"))!;

describe("the farm's storage", () => {
  it("is the only one allowed once it is named", () => {
    vi.stubEnv("STORAGE_HOST", "farm.supabase.co");
    expect(storage()).toEqual([{ protocol: "https", hostname: "farm.supabase.co", pathname: "/storage/v1/**" }]);
    expect(imgSrc()).toContain("https://farm.supabase.co");
    expect(imgSrc()).not.toContain("*");
  });

  it("may be pasted as an address, as Supabase shows it", () => {
    vi.stubEnv("STORAGE_HOST", " https://farm.supabase.co/ ");
    expect(storage().map((pattern) => pattern.hostname)).toEqual(["farm.supabase.co"]);
    expect(imgSrc()).toContain("https://farm.supabase.co ");
  });

  it.each(["*.supabase.co", "**", "farm.supabase.co; script-src *", "farm supabase"])(
    "refuses to build with %s, which is not one host",
    (value) => {
      vi.stubEnv("STORAGE_HOST", value);
      expect(() => imagesConfig()).toThrow(/STORAGE_HOST/);
      expect(() => contentSecurityPolicy()).toThrow(/STORAGE_HOST/);
    },
  );

  it("still shows photographs before it is named, from storage addresses only", () => {
    vi.stubEnv("STORAGE_HOST", "");
    expect(storage()).toEqual([{ protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/**" }]);
    expect(imgSrc()).toContain("https://*.supabase.co");
  });
});
