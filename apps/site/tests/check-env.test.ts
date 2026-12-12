import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { checkEnv } from "../scripts/check-env.mjs";

/**
 * Spec 21, ENV-7: the build's variables are checked before `next build`.
 * They are built into the JavaScript, so a wrong one ships silently.
 */

type Env = Record<string, string | undefined>;

const production: Env = {
  VERCEL: "1",
  API_URL: "https://api.kuyashfarm.com/api/v1",
  SITE_URL: "https://kuyashfarm.com",
  GOOGLE_CLIENT_ID: "1234-abc.apps.googleusercontent.com",
  REVALIDATE_SECRET: "r".repeat(64),
  SITE_SERVER_TOKEN: "t".repeat(64),
};

const staging: Env = {
  VERCEL: "1",
  API_URL: "https://staging.api.kuyashfarm.com/api/v1",
  SITE_URL: "https://staging.kuyashfarm.com",
  SESSION_HINT_COOKIE: "kuyash_session_staging",
  GOOGLE_CLIENT_ID: "1234-abc.apps.googleusercontent.com",
  REVALIDATE_SECRET: "s".repeat(64),
  SITE_SERVER_TOKEN: "u".repeat(64),
};

function names(env: Env, kind: "errors" | "warnings" = "errors"): string[] {
  return checkEnv(env)[kind].map((problem: { name: string }) => problem.name);
}

describe("good environments pass", () => {
  it("production", () => {
    expect(checkEnv(production)).toEqual({ errors: [], warnings: [] });
  });

  it("staging", () => {
    expect(checkEnv(staging)).toEqual({ errors: [], warnings: [] });
  });

  it("a local build against a local API", () => {
    expect(names({ API_URL: "http://127.0.0.1:8000/api/v1" })).toEqual([]);
  });

  it("CI's build", () => {
    expect(names({ API_URL: "https://api.example.invalid/api/v1" })).toEqual([]);
  });

  it("the old NEXT_PUBLIC_ names still count", () => {
    const legacy: Env = {
      VERCEL: "1",
      REVALIDATE_SECRET: "r".repeat(64),
      SITE_SERVER_TOKEN: "t".repeat(64),
    };
    for (const name of ["API_URL", "SITE_URL", "GOOGLE_CLIENT_ID"]) {
      legacy[`NEXT_PUBLIC_${name}`] = production[name];
    }
    expect(checkEnv(legacy)).toEqual({ errors: [], warnings: [] });
  });
});

describe("API_URL", () => {
  it.each([
    ["missing", undefined],
    ["not a URL", "api.kuyashfarm.com/api/v1"],
    ["without /api/v1", "https://api.kuyashfarm.com"],
    ["with a trailing slash", "https://api.kuyashfarm.com/api/v1/"],
    ["over http on Vercel", "http://api.kuyashfarm.com/api/v1"],
    ["localhost on Vercel", "https://localhost:8000/api/v1"],
    ["0.0.0.0 on Vercel", "https://0.0.0.0:8000/api/v1"],
  ])("%s is an error", (_, value) => {
    expect(names({ ...production, API_URL: value })).toContain("API_URL");
  });
});

describe("SITE_URL", () => {
  it("over http on Vercel", () => {
    expect(names({ ...production, SITE_URL: "http://kuyashfarm.com" })).toContain("SITE_URL");
  });

  it("with a path", () => {
    expect(names({ ...production, SITE_URL: "https://kuyashfarm.com/shop" })).toContain(
      "SITE_URL",
    );
  });

  it("missing on Vercel is a warning", () => {
    expect(names({ ...production, SITE_URL: undefined }, "warnings")).toContain("SITE_URL");
  });
});

describe("the back-office apps (SA-5)", () => {
  const apps: Env = {
    ADMIN_APP_URL: "https://staging.admin.kuyashfarm.com",
    STAFF_APP_URL: "https://staging.staff.kuyashfarm.com",
    DRIVER_APP_URL: "https://staging.driver.kuyashfarm.com",
  };

  it("staging with its three apps passes", () => {
    expect(checkEnv({ ...staging, ...apps })).toEqual({ errors: [], warnings: [] });
  });

  it("an app address with a path", () => {
    expect(names({ ...staging, ADMIN_APP_URL: "https://staging.admin.kuyashfarm.com/admin" })).toEqual([
      "ADMIN_APP_URL",
    ]);
  });

  it("an app over http on Vercel", () => {
    expect(names({ ...staging, STAFF_APP_URL: "http://staging.staff.kuyashfarm.com" })).toEqual([
      "STAFF_APP_URL",
    ]);
  });

  it("an app on another registrable domain never shares the session", () => {
    expect(names({ ...production, DRIVER_APP_URL: "https://driver.example.org" })).toEqual([
      "DRIVER_APP_URL",
    ]);
  });
});

describe("across variables", () => {
  it("an API on another registrable domain: the refresh cookie is never sent", () => {
    expect(names({ ...production, API_URL: "https://kuyash-api.onrender.com/api/v1" })).toContain(
      "API_URL",
    );
  });

  it("staging's API is not under the site, so the hint needs its own name", () => {
    expect(names({ ...staging, SESSION_HINT_COOKIE: undefined })).toContain(
      "SESSION_HINT_COOKIE",
    );
    expect(names({ ...staging, SESSION_HINT_COOKIE: "kuyash_session" })).toContain(
      "SESSION_HINT_COOKIE",
    );
  });

  it("a cookie name a browser would not keep", () => {
    expect(names({ ...production, SESSION_HINT_COOKIE: "kuyash session;" })).toContain(
      "SESSION_HINT_COOKIE",
    );
  });
});

describe("other values", () => {
  it("a Google client ID that is not a web client ID", () => {
    expect(names({ ...production, GOOGLE_CLIENT_ID: "1234" })).toContain("GOOGLE_CLIENT_ID");
  });

  it("a short revalidation secret", () => {
    expect(names({ ...production, REVALIDATE_SECRET: "short" })).toContain("REVALIDATE_SECRET");
  });

  it("no revalidation secret on Vercel is a warning", () => {
    expect(names({ ...production, REVALIDATE_SECRET: undefined }, "warnings")).toContain(
      "REVALIDATE_SECRET",
    );
  });

  it("a short site server token", () => {
    expect(names({ ...production, SITE_SERVER_TOKEN: "short" })).toContain("SITE_SERVER_TOKEN");
  });

  it("no site server token on Vercel is a warning (P8-A-1)", () => {
    expect(names({ ...production, SITE_SERVER_TOKEN: undefined }, "warnings")).toContain(
      "SITE_SERVER_TOKEN",
    );
  });

  it("a sample rate outside 0 to 1", () => {
    expect(names({ ...production, SENTRY_TRACES_SAMPLE_RATE: "5" })).toContain(
      "SENTRY_TRACES_SAMPLE_RATE",
    );
  });
});

describe("leftovers", () => {
  it("a NEXT_PUBLIC_ variable nothing reads", () => {
    expect(names({ ...production, NEXT_PUBLIC_API_BASE: "x" }, "warnings")).toContain(
      "NEXT_PUBLIC_API_BASE",
    );
  });

  it("an old name beside the new one is ignored, so it is reported", () => {
    const env = { ...production, NEXT_PUBLIC_API_URL: "https://old.kuyashfarm.com/api/v1" };
    expect(names(env, "warnings")).toContain("NEXT_PUBLIC_API_URL");
  });

  it("Vercel's own system variables are not leftovers", () => {
    expect(names({ ...production, NEXT_PUBLIC_VERCEL_ENV: "production" }, "warnings")).toEqual(
      [],
    );
  });
});

describe("no value is ever printed", () => {
  it("messages hold no value", () => {
    const secret = "Z".repeat(10);
    const env: Env = {
      VERCEL: "1",
      API_URL: "http://hunter2.example/api",
      SITE_URL: "http://site-secret.example/path",
      GOOGLE_CLIENT_ID: "client-secret-id",
      REVALIDATE_SECRET: secret,
      SESSION_HINT_COOKIE: "bad name!",
    };
    const { errors, warnings } = checkEnv(env);
    const text = [...errors, ...warnings]
      .map((problem: { message: string }) => problem.message)
      .join("\n");
    for (const value of [secret, "hunter2", "site-secret", "client-secret-id", "bad name!"]) {
      expect(text).not.toContain(value);
    }
  });
});

describe("it runs before every build", () => {
  it("is the prebuild step", () => {
    const pkg = JSON.parse(readFileSync(join(__dirname, "..", "package.json"), "utf8"));
    expect(pkg.scripts.prebuild).toBe("node scripts/check-env.mjs");
  });
});
