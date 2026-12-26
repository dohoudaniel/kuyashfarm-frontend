import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * What a hijacked action could reach (A4 FSEC-14, OPS-17).
 *
 * An action named by a tag runs whatever that tag points at today, and tags
 * have been moved to stolen code. A commit cannot be moved. The workflow's own
 * token could also write to the repository, and the token that reads the
 * private backend was left on disk for every later step, `npm ci` included.
 */
const WORKFLOWS = join(__dirname, "../../../.github/workflows");
const files = readdirSync(WORKFLOWS).map((name) => [name, readFileSync(join(WORKFLOWS, name), "utf8")] as const);

describe.each(files)("%s", (_name, workflow) => {
  it("names every action by its commit", () => {
    const actions = [...workflow.matchAll(/uses:\s*(\S+)/g)].map((match) => match[1]);

    expect(actions.length).toBeGreaterThan(0);
    expect(actions.filter((action) => !/@[0-9a-f]{40}$/.test(action))).toEqual([]);
  });

  it("may only read the repository", () => {
    expect(workflow).toMatch(/^permissions:\n {2}contents: read$/m);
    expect(workflow).not.toMatch(/:\s*write\b/);
  });

  it("does not leave a token on disk after a checkout", () => {
    const checkouts = workflow.split(/uses:\s*actions\/checkout@/).slice(1);

    expect(checkouts.length).toBeGreaterThan(0);
    for (const rest of checkouts) {
      expect(rest.split(/\n\s*- /)[0]).toContain("persist-credentials: false");
    }
  });
});
