import { defineConfig } from "vitest/config";

/**
 * `npx vitest run` from the repository root runs every workspace's tests
 * (SA-1, spec 23). Each project keeps its own config: the site's sets jsdom,
 * the setup file and the `@/` alias.
 */
export default defineConfig({
  test: {
    projects: ["apps/site"],
  },
});
