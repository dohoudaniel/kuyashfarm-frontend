import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

/**
 * CI runs on every branch that deploys.
 *
 * `staging` deploys automatically on push (the staging Vercel project's
 * production branch), but CI ran only on `main`, `dohoudaniel` and pull
 * requests, so a direct push to `staging` reached the test environment
 * unchecked.
 */
describe("the CI workflow", () => {
  it("runs on pushes to main and to staging", () => {
    const workflow = readFileSync("../../.github/workflows/ci.yml", "utf8");
    const branches = workflow.match(/push:\s*\n\s*branches:\s*\[([^\]]*)\]/)?.[1] ?? "";
    const names = branches.split(",").map((b) => b.trim());

    expect(names).toContain("main");
    expect(names).toContain("staging");
  });
});
