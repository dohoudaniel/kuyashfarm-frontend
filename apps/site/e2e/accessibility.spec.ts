import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { hydrated } from "./hydrated";
import { placeOrder, signedInCustomer } from "./customer";
import { ADMIN_ROUTES, CUSTOMER_ROUTES, DRIVER_ROUTES, PUBLIC_ROUTES, dynamicRoutes } from "./routes";
import { ADMIN, DRIVER, signIn } from "./staff";

/**
 * WCAG 2.2 AA, checked by axe on real pages (Phase 4 task 6).
 *
 * The checkout path first — the pages a customer must get through to buy —
 * then every other public page. A serious or critical violation fails the
 * run. Automated checks find perhaps a third of real problems (they cannot
 * judge whether alt text is meaningful or whether focus order makes sense),
 * so this is a floor, not a certificate.
 *
 * The first run found the same few failures on almost every page: faint white
 * text on the dark sections, light grey text on white, two colour tokens just
 * under 4.5:1, and the chat button named "Open chat" over the words "Chat with
 * us".
 */

const API = process.env.E2E_API_URL ?? "http://127.0.0.1:8000/api/v1";
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

// The service pages are long and animated; axe on one takes seconds alone and
// far longer on a loaded runner.
test.describe.configure({ timeout: 90_000 });

async function audit(page: Page, label: string) {
  // Let entrance animations finish: axe measures the colours on screen, and
  // text mid-fade reads as low contrast.
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1200);
  // A fixed wait was enough in Chromium, not in WebKit, which started some
  // entrance fades later; wait for every finite animation to end as well.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((a) => a.playState !== "running" || a.effect?.getComputedTiming().iterations === Infinity),
  );
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  const blocking = results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({
      rule: v.id,
      help: v.help,
      nodes: v.nodes.slice(0, 5).map((n) => `${n.target.join(" ")} — ${n.failureSummary?.split("\n")[1]?.trim() ?? ""}`),
    }));
  expect(blocking, `${label}: ${JSON.stringify(blocking, null, 2)}`).toEqual([]);
}

async function first<T>(path: string, pick: (data: unknown) => T | undefined): Promise<T | undefined> {
  const response = await fetch(`${API}${path}`);
  if (!response.ok) return undefined;
  const body = (await response.json()) as { data: unknown };
  return pick(body.data);
}

// Both ends of the range the design system is checked at (Phase 7, DS-4): a
// phone and a wide desktop. Desktop Chrome's own viewport is 1280 wide.
const WIDTHS = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
];

for (const viewport of WIDTHS) {
  test.describe(`at ${viewport.width} px`, () => {
    test.use({ viewport });

    test.describe("accessibility: the checkout path", () => {
      for (const path of ["/", "/shop", "/shop/vegetables", "/login", "/register", "/forgot-password", "/orders"]) {
        test(`${path} has no serious or critical violations`, async ({ page }) => {
          await page.goto(path);
          await audit(page, path);
        });
      }

      test("a product page has none", async ({ page }) => {
        const product = await first("/products/?page_size=1", (d) => (d as { results: { slug: string; category_slug: string }[] }).results[0]);
        test.skip(!product, "no products seeded");
        await page.goto(`/shop/${product!.category_slug}/${product!.slug}`);
        await audit(page, "product page");
      });

      test("the cart drawer and the checkout form have none", async ({ page }) => {
        await page.goto("/shop/vegetables");
        await (await hydrated(page.getByRole("button", { name: /^Add .+ to cart$/ }).first())).click();
        const cart = page.getByRole("button", { name: /^Cart, [1-9]/ });
        await expect(cart).toBeVisible();

        await cart.click();
        await audit(page, "cart drawer");

        await page.goto("/checkout");
        await expect(page.getByRole("heading", { name: "Your order" })).toBeVisible();
        await audit(page, "checkout");
      });

      // Home and navigation (Phase 7 step 3): the open menus and a 404.
      test("the open menu and a 404 have none", async ({ page }) => {
        await page.goto("/");
        if (viewport.width < 1024) {
          const toggle = page.getByRole("button", { name: "Menu" });
          await (await hydrated(toggle)).click();
          await expect(toggle).toHaveAttribute("aria-expanded", "true");
          await audit(page, "phone menu, open");
        } else {
          const menu = page.getByRole("button", { name: "Our work" });
          await (await hydrated(menu)).click();
          await expect(menu).toHaveAttribute("aria-expanded", "true");
          await audit(page, "desktop menu, open");
        }

        await page.goto("/this-page-does-not-exist");
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await audit(page, "404");
      });

      // The academy's booking page (Phase 7 step 5, AB-5): a guest books a
      // seat on the first open class and lands on their booking.
      test("a booking page has none", async ({ page, request }) => {
        const classes = (await (await request.get(`${API}/academy/classes/`)).json()).data as {
          slug: string;
          is_open_for_registration: boolean;
        }[];
        const open = classes.find((cls) => cls.is_open_for_registration);
        test.skip(!open, "no bookable class seeded");
        await page.goto(`/academy/classes/${open!.slug}`);
        await expect(page.getByRole("heading", { name: /Register for this class/ })).toBeVisible();
        await (await hydrated(page.getByLabel(/full name/i))).fill("Adaeze Okonkwo");
        await page.getByLabel(/email address/i).fill(`e2e-axe-booking-${viewport.width}-${Date.now()}@example.com`);
        await page.getByLabel(/phone number/i).fill("08031234567");
        await page.getByRole("button", { name: /confirm registration/i }).click();
        await page.waitForURL(/\/academy\/registrations\/[^/]+/, { timeout: 25_000 });
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 15_000 });
        await audit(page, "booking page");
      });

      // Signed in (AB-9): the academy dashboard and both business pages,
      // which show the application form in place of the sign-in prompt.
      test("the academy dashboard and the business pages have none, signed in", async ({ page, request }) => {
        test.setTimeout(150_000);
        await signedInCustomer(page, request, `ab-${viewport.width}`);
        for (const path of ["/academy/dashboard", "/become-distributor", "/become-wholesaler"]) {
          await page.goto(path);
          await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 15_000 });
          await audit(page, `${path}, signed in`);
        }
      });

      // The account pages of the shop redesign (Phase 7 step 2), signed in,
      // with one order placed so the history and the order page have content.
      test("order history, an order, the account and saved items have none, signed in", async ({ page, request }) => {
        test.setTimeout(180_000);
        await signedInCustomer(page, request, String(viewport.width));

        await placeOrder(page);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 15_000 });
        await audit(page, "order page");

        await page.goto("/orders");
        await expect(page.getByRole("tab", { name: "All" })).toBeVisible({ timeout: 15_000 });
        await audit(page, "order history");

        for (const path of ["/profile", "/saved"]) {
          await page.goto(path);
          await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 15_000 });
          await audit(page, `${path}, signed in`);
        }
      });
    });

    // The back office (Phase 7 step 6, BO-8), signed in as the e2e
    // administrator, and the driver's screen as the e2e driver.
    test.describe("accessibility: the back office", () => {
      // There is no page per order; an order is worked on in its dialogs, so
      // "an order" is the refund or shipment dialog when the queue offers one.
      const SCREENS = [
        "/admin",
        "/admin/orders",
        "/admin/categories",
        "/admin/inventory",
        "/admin/users",
        "/admin/applications",
        "/admin/academy",
        "/admin/showcase",
        "/admin/blog",
        "/admin/settings",
        "/admin/system",
      ];

      test("its screens have none", async ({ page }) => {
        test.setTimeout(360_000);
        await signIn(page, ADMIN, "/admin");
        for (const path of SCREENS) {
          await page.goto(path);
          await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 20_000 });
          await audit(page, `${path}, administrator`);
        }
      });

      test("an order's dialog and a product's photographs have none", async ({ page }) => {
        test.setTimeout(180_000);
        await signIn(page, ADMIN, "/admin/orders");
        await expect(page.getByRole("heading", { level: 1, name: "Orders" })).toBeVisible({ timeout: 20_000 });
        const action = page.getByRole("button", { name: /^Ship |^Refund/ }).first();
        if (await action.isVisible().catch(() => false)) {
          await action.click();
          await expect(page.getByRole("dialog")).toBeVisible();
          await audit(page, "an order's dialog");
          await page.keyboard.press("Escape");
        }

        await page.goto("/admin/products");
        await expect(page.getByRole("heading", { level: 1, name: "Products" })).toBeVisible({ timeout: 20_000 });
        await audit(page, "/admin/products");
        // The list under "Find a product": the first product in it.
        const product = page.getByRole("list", { name: "Products", exact: true }).getByRole("button").first();
        await product.click();
        // On a phone the opened product takes the list's place.
        if (viewport.width < 1024) await expect(page.getByRole("button", { name: "All products" })).toBeVisible();
        else await expect(product).toHaveAttribute("aria-current", "true");
        await audit(page, "a product's photographs");
      });

      if (viewport.width < 1024) {
        test("the More sheet has none", async ({ page }) => {
          await signIn(page, ADMIN, "/admin");
          await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 20_000 });
          await page.getByRole("navigation", { name: "Back office tabs" }).getByRole("button", { name: "More" }).click();
          await expect(page.getByRole("dialog", { name: "All screens" })).toBeVisible();
          await audit(page, "the More sheet");
        });
      }

      test("the driver's screen has none", async ({ page }) => {
        await signIn(page, DRIVER, "/driver");
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 20_000 });
        await audit(page, "/driver");
      });
    });

    // Every page in e2e/routes.ts (Phase 7 step 7, VR-2): the per-step blocks
    // above and below check pages in their states; this one checks the
    // pages between them, from the same list as the probe.
    test.describe("accessibility: every page", () => {
      async function sweep(page: Page, paths: string[], who: string) {
        const failures: string[] = [];
        for (const path of paths) {
          await page.goto(path);
          await expect(page.locator("main").first()).toBeVisible({ timeout: 20_000 });
          try {
            await audit(page, `${path}, ${who}`);
          } catch (error) {
            failures.push(String(error).split("\n").slice(0, 12).join("\n"));
          }
        }
        expect(failures, failures.join("\n\n")).toEqual([]);
      }

      test("signed out", async ({ page }) => {
        test.setTimeout(600_000);
        const { routes } = await dynamicRoutes();
        await sweep(page, [...PUBLIC_ROUTES, ...routes], "signed out");
      });

      test("signed in as a customer with an order", async ({ page, request }) => {
        test.setTimeout(400_000);
        await signedInCustomer(page, request, `vr2-${viewport.width}`);
        const order = await placeOrder(page);
        await sweep(page, CUSTOMER_ROUTES.map((path) => path.replace("{order}", encodeURIComponent(order))), "customer");
      });

      test("signed in as the administrator, and as the driver", async ({ page, browser }) => {
        test.setTimeout(600_000);
        await signIn(page, ADMIN, "/admin");
        await sweep(page, ADMIN_ROUTES, "administrator");
        // axe needs a page from a context of its own, not browser.newPage().
        const context = await browser.newContext({ viewport });
        try {
          const driver = await context.newPage();
          await signIn(driver, DRIVER, "/driver");
          await sweep(driver, DRIVER_ROUTES, "driver");
        } finally {
          await context.close();
        }
      });
    });

    test.describe("accessibility: the rest of the site", () => {
      const PAGES = [
        "/about",
        "/contact",
        "/academy",
        "/academy/programs",
        "/blog",
        "/become-wholesaler",
        "/become-distributor",
        "/saved",
        "/privacy",
        "/terms",
        "/cookies",
        "/services/poultry",
        "/services/livestock",
        "/services/fish-farming",
        "/services/crop-vegetable-production",
        "/services/palm-oil-production",
        "/services/groundnut-oil-production",
        "/services/paper-crate-manufacturing",
        // "What we are building" (Phase 7 step 4, SP-6).
        "/projects",
        "/projects/water-factory",
        "/projects/palm-oil-refinery",
        "/projects/slaughter-house",
        "/projects/soap-tissue-factory",
      ];
      for (const path of PAGES) {
        test(`${path} has no serious or critical violations`, async ({ page }) => {
          await page.goto(path);
          await audit(page, path);
        });
      }

      // A mistyped division address lands on the 404, with its hint (SP-10).
      test("a 404 under /services/ has none", async ({ page }) => {
        await page.goto("/services/no-such-division");
        await expect(page.getByText(/listed under what we grow/i)).toBeVisible();
        await audit(page, "404 under /services/");
      });

      // A page drawn from a record staff publish under a new address (SP-3):
      // created through the staff API, audited, then deleted.
      test("a service page from a record with a new address has none", async ({ page, request }) => {
        const signedIn = await request.post(`${API}/auth/login/`, {
          data: { email: "e2e-admin@kuyashfarms.test", password: "AnE2eP4ssword!" },
        });
        expect(signedIn.status(), await signedIn.text()).toBe(200);
        const asAdmin = { Authorization: `Bearer ${(await signedIn.json()).data.access_token}` };
        const slug = `e2e-axe-${viewport.width}-${Date.now()}`;
        const created = await request.post(`${API}/staff/showcase/`, {
          headers: asAdmin,
          data: {
            kind: "SERVICE",
            slug,
            title: "Honey",
            summary: "Honey from our own hives, collected by hand.",
            is_published: true,
            steps: [{ title: "Keep the hives", text: "We keep the hives at the edge of the farm." }],
            faqs: [{ question: "Is it raw?", answer: "Yes, it is not heated." }],
          },
        });
        expect(created.status(), await created.text()).toBe(201);
        try {
          await page.goto(`/services/${slug}`);
          await expect(page.getByRole("heading", { level: 1, name: "Honey" })).toBeVisible();
          await audit(page, "service from a new record");
        } finally {
          // Node's fetch: Playwright's client fails to parse the dev server's
          // empty 204 reply, though the delete succeeds.
          const removed = await fetch(`${API}/staff/showcase/${slug}/`, { method: "DELETE", headers: asAdmin });
          expect(removed.status).toBe(204);
        }
      });

      test("a class page has none", async ({ page }) => {
        const slug = await first("/academy/classes/", (d) => (d as { slug: string }[])[0]?.slug);
        test.skip(!slug, "no classes seeded");
        await page.goto(`/academy/classes/${slug}`);
        await audit(page, "class page");
      });
    });
  });
}
