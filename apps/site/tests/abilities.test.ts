import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { ABILITIES, holds } from "@kuyash/auth/abilities";

import { ADMIN_ABILITIES, STAFF_ABILITIES } from "./accounts";

/**
 * RB-6 (spec 24): the back office reads `abilities` from `/auth/me/`. The
 * names are the backend's; a renamed ability there would silently hide a
 * screen here, so the lists are compared whenever the backend is checked out
 * beside this repository (the workspace layout). CI has only this repository
 * and skips the comparison.
 */

const RBAC = join(__dirname, "..", "..", "..", "..", "kuyashfarm-backend", "core", "rbac.py");

describe("holds", () => {
  it("is true only for an ability the account has", () => {
    expect(holds({ abilities: ["orders.view"] }, "orders.view")).toBe(true);
    expect(holds({ abilities: ["orders.view"] }, "orders.refund")).toBe(false);
  });

  it("is false with no account or no list", () => {
    expect(holds(null, "orders.view")).toBe(false);
    expect(holds({}, "orders.view")).toBe(false);
  });
});

describe.runIf(existsSync(RBAC))("the backend's abilities", () => {
  const source = existsSync(RBAC) ? readFileSync(RBAC, "utf8") : "";
  const enumBody = source.split("class Ability(StrEnum):")[1]?.split("\n\n\n")[0] ?? "";
  const backend = [...enumBody.matchAll(/^\s+[A-Z_]+ = "([a-z_.]+)"/gm)].map((match) => match[1]);

  it("are the same names", () => {
    expect([...ABILITIES].sort()).toEqual([...backend].sort());
  });

  it("give staff what the test accounts give them", () => {
    const staffBody = source.split("_STAFF = frozenset(")[1]?.split(")\n")[0] ?? "";
    const staff = [...staffBody.matchAll(/Ability\.([A-Z_]+)/g)].map((match) =>
      match[1].toLowerCase().replace("_", "."),
    );
    expect([...STAFF_ABILITIES].sort()).toEqual(staff.sort());
    expect(ADMIN_ABILITIES).not.toContain("delivery.drive");
  });
});
