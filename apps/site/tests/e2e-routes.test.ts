import { readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

import {
  ADMIN_ROUTES,
  CUSTOMER_ROUTES,
  DRIVER_ROUTES,
  DYNAMIC_KINDS,
  FLOW_ONLY_ROUTES,
  PUBLIC_ROUTES,
} from "../e2e/routes";

/**
 * The probe and the site-wide axe pass (Phase 7 step 7, VR-1 and VR-2) read
 * `e2e/routes.ts`. A page added under `app/` and left out of it would never
 * be checked, so this fails until it is listed, resolved from the API, or
 * named as reached only through a flow.
 */

const APP = join(__dirname, "..", "app");

function appRoutes(): string[] {
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (entry === "page.tsx") {
        const route = `/${relative(APP, dir).split(sep).join("/")}`.replace(/\/$/, "");
        found.push(route === "" ? "/" : route);
      }
    }
  };
  walk(APP);
  return found.sort();
}

const LISTED = [...PUBLIC_ROUTES, ...CUSTOMER_ROUTES, ...ADMIN_ROUTES, ...DRIVER_ROUTES];

describe("the route list the probe reads", () => {
  it("accounts for every page under app/", () => {
    const unaccounted = appRoutes().filter((route) => {
      if (FLOW_ONLY_ROUTES.includes(route) || DYNAMIC_KINDS.includes(route)) return false;
      const segments = route.split("/");
      return !LISTED.some((listed) => {
        const parts = listed.split("/");
        return (
          parts.length === segments.length &&
          segments.every((segment, i) => segment === parts[i] || /^\[.+\]$/.test(segment))
        );
      });
    });
    expect(unaccounted).toEqual([]);
  });

  it("lists only pages that exist", () => {
    const routes = appRoutes();
    const stale = [...LISTED, ...FLOW_ONLY_ROUTES, ...DYNAMIC_KINDS].filter((listed) => {
      const parts = listed.split("/");
      return !routes.some((route) => {
        const segments = route.split("/");
        return (
          segments.length === parts.length &&
          segments.every((segment, i) => segment === parts[i] || /^\[.+\]$/.test(segment))
        );
      });
    });
    expect(stale).toEqual([]);
  });
});
