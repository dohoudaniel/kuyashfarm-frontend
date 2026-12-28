/**
 * Vitest setup, run once before every test file.
 *
 * Two things happen here, and both exist to stop one test's state reaching
 * another: the rendered tree is unmounted, and both web storages are cleared.
 * A remembered guest order leaking between tests would make an ownership
 * assertion pass for the wrong reason, which is worse than failing.
 */

import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, vi } from "vitest";
import { cleanup, configure } from "@testing-library/react";

// Tests read source files relative to the app (`process.cwd()`). From the
// repository root (`npx vitest run`, SA-1) the process starts there instead,
// so move into the app first; `vitest.config.ts` names it. Each test file
// runs in its own process.
if (process.env.KUYASH_APP_ROOT) process.chdir(process.env.KUYASH_APP_ROOT);

/**
 * How long `findBy…` and `waitFor` wait for something to appear: 5 seconds,
 * not the default 1. A back-office page takes a little over a second to render
 * on a busy computer, so three tests failed at random before their page was
 * there (`admin-academy-content`, `admin-ledger`, `admin-academy-ops`), for the
 * reason `testTimeout` in `vitest.config.ts` is 15 seconds. To see it, run
 * them on one core: `taskset -c 0 npx vitest run <the three files>`. What is
 * looked for is unchanged, and something that never appears still fails.
 */
configure({ asyncUtilTimeout: 5_000 });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// Storage is per-test. Leaking a remembered guest order between tests would
// make ownership assertions pass for the wrong reason.
beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
});
