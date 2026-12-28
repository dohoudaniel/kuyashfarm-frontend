import { expect, test, type Page } from "@playwright/test";

import { placeOrder, signedInCustomer } from "./customer";
import { hydrated } from "./hydrated";
import { probe, type ProbeResult } from "./probe";
import { ADMIN_ROUTES, CUSTOMER_ROUTES, DRIVER_ROUTES, PUBLIC_ROUTES, dynamicRoutes } from "./routes";
import { ADMIN, DRIVER, signIn } from "./staff";

/**
 * The probe on every page (Phase 7 step 7, VR-1;
 * `product-docs/15_VERIFY_SPEC.md`): no sideways scroll, 44 px controls, no
 * text under 12 px, one h1 and one main, no skipped heading levels. At a
 * phone's width and a computer's, signed out and signed in.
 */

test.describe.configure({ timeout: 300_000 });

// A phone is touched and a computer has a mouse. The footer's rows are 44 px
// for the first and 32 px for the second, so a narrow window with a mouse
// would measure neither.
const DEVICES = [
  { viewport: { width: 390, height: 844 }, hasTouch: true },
  { viewport: { width: 1440, height: 900 }, hasTouch: false },
];

/** Every problem on a page, as "path: check: detail" lines. */
async function problems(page: Page, path: string): Promise<string[]> {
  await page.goto(path);
  await expect(page.locator("main").first()).toBeVisible({ timeout: 20_000 });
  await hydrated(page.locator("body"));
  await page.waitForLoadState("networkidle");
  // On a busy computer the network can fall quiet between signing in and
  // fetching the order, and the probe then read the loading placeholder. A
  // page whose heading never comes is still measured, and still fails.
  await page.locator("h1").first().waitFor({ timeout: 15_000 }).catch(() => {});
  const result = await probe(page);
  return (Object.keys(result) as (keyof ProbeResult)[]).flatMap((check) =>
    result[check].map((detail) => `${path}: ${check}: ${detail}`),
  );
}

async function sweep(page: Page, paths: string[]) {
  const found: string[] = [];
  for (const path of paths) found.push(...(await problems(page, path)));
  expect(found, found.join("\n")).toEqual([]);
}

test.describe("the probe itself", () => {
  test("finds each kind of problem on a page built to have them", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.setContent(`
      <div style="width: 600px">wide</div>
      <button style="width: 20px; height: 20px">x</button>
      <p style="font-size: 10px">tiny</p>
      <h1>One</h1><h1>Two</h1>
      <h2>Section</h2><h4>Skipped</h4>
    `);
    const result = await probe(page);
    expect(result.overflow).toHaveLength(1);
    expect(result.targets).toEqual([expect.stringContaining("20×20")]);
    expect(result.smallText).toEqual([expect.stringContaining("10px")]);
    expect(result.landmarks).toEqual([expect.stringContaining("2 h1"), "0 main"]);
    expect(result.headings).toEqual([expect.stringContaining("h2 →")]);
  });

  test("passes a page that has none; a link in a sentence or a stretched link may be small", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.setContent(`
      <main><h1>Title</h1><h2>Part</h2>
        <p>Read the <a href="/terms">terms</a> first.</p>
        <button style="width: 44px; height: 44px">Go</button>
        <article style="position: relative; width: 200px; height: 120px">
          <a href="/card" class="stretched" style="font-size: 14px">Card</a>
        </article>
        <style>.stretched::after { content: ""; position: absolute; inset: 0; }</style>
        <span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);font-size:8px">hidden</span>
      </main>
    `);
    expect(await probe(page)).toEqual({ overflow: [], targets: [], smallText: [], landmarks: [], headings: [] });
  });

  test("a footer link may be 32 px tall with a mouse, and nothing else may", async ({ browser }) => {
    const row = (name: string, height: number) =>
      `<a href="/x" style="display: inline-block; width: 60px; height: ${height}px">${name}</a>`;
    const html = `
      <main><h1>Title</h1>${row("Main", 32)}<article><footer>${row("Article", 32)}</footer></article></main>
      <footer>${row("Row", 32)}${row("Low", 31)}<button style="width: 60px; height: 32px">Press</button></footer>`;
    const small = async (hasTouch: boolean) => {
      const context = await browser.newContext({ hasTouch });
      try {
        const page = await context.newPage();
        await page.setContent(html);
        return (await probe(page)).targets.map((line) => /"(\w+)"/.exec(line)?.[1]);
      } finally {
        await context.close();
      }
    };
    expect(await small(false)).toEqual(["Main", "Article", "Low", "Press"]);
    expect(await small(true)).toEqual(["Main", "Article", "Row", "Low", "Press"]);
  });
});

for (const { viewport, hasTouch } of DEVICES) {
  test.describe(`the probe at ${viewport.width} px`, () => {
    test.use({ viewport, hasTouch });

    test("every public page passes", async ({ page }) => {
      const { routes } = await dynamicRoutes();
      await sweep(page, [...PUBLIC_ROUTES, ...routes]);
    });

    test("every customer page passes, signed in with an order", async ({ page, request }) => {
      await signedInCustomer(page, request, `probe-${viewport.width}`);
      const order = await placeOrder(page);
      await sweep(page, CUSTOMER_ROUTES.map((path) => path.replace("{order}", encodeURIComponent(order))));
    });

    test("every back-office page passes", async ({ page }) => {
      await signIn(page, ADMIN, "/admin");
      await sweep(page, ADMIN_ROUTES);
    });

    test("the driver's page passes", async ({ page }) => {
      await signIn(page, DRIVER, "/driver");
      await sweep(page, DRIVER_ROUTES);
    });
  });
}
