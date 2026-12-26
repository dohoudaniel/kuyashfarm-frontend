import { expect, it, vi } from "vitest";

/**
 * No app announces what it is built with (A4 FSEC-15). `X-Powered-By: Next.js`
 * helps nobody but someone matching sites to a published fault.
 */
vi.stubEnv("SITE_URL", "https://kuyashfarm.example");

it.each([
  ["site", () => import("../next.config")],
  ["admin", () => import("../../admin/next.config")],
  ["staff", () => import("../../staff/next.config")],
  ["driver", () => import("../../driver/next.config")],
])("the %s app does not send X-Powered-By", async (_app, load) => {
  expect((await load()).default.poweredByHeader).toBe(false);
});
