import { expect, test } from "@playwright/test";

import { ADMIN, DRIVER, STAFF_PASSWORD, signIn } from "./staff";
import { verifyByEmail } from "./verify-email";

/**
 * The staff and driver journeys.
 *
 * Everything else in this suite is a customer. These cover the two planes that
 * had no browser coverage at all, and one of them — delivery — had never been
 * driven through a UI in any form: 30 API tests, screens that build and render,
 * and no proof that a run could actually go planned → loaded → out → delivered
 * with a human pressing the buttons.
 *
 * The accounts come from `manage.py seed_e2e`, because they cannot be created
 * through the API. Registration only ever produces a `CUSTOMER`, deliberately,
 * so that no request can grant itself back-office access — which means a
 * browser test cannot bootstrap a staff account either.
 *
 * Run against a real API and a real build, like the rest of this directory. A
 * test that mocks the API cannot catch the class of bug that has dominated this
 * project: the two sides disagreeing about a contract.
 */

const API = process.env.E2E_API_URL ?? "http://127.0.0.1:8000/api/v1";
const PASSWORD = STAFF_PASSWORD;

test.describe("the back office", () => {
  test("a customer is told plainly that /admin is not for them", async ({ page, request }) => {
    // Not a silent redirect: that reads as a broken link, and they may have
    // followed one from a colleague. Saying so reveals nothing, because
    // `is_back_office` is already on their own /auth/me/ response.
    const email = `e2e-customer-${Date.now()}@example.com`;
    const created = await request.post(`${API}/auth/register/`, {
      data: {
        email,
        password: PASSWORD,
        password_confirm: PASSWORD,
        full_name: "Chidi Nwosu",
        accept_terms: true,
      },
    });
    expect(created.status()).toBe(202);
    // An unverified account cannot sign in (B3).
    await verifyByEmail(request, email);

    await signIn(page, email, "/admin");

    // As a heading: WebKit's route announcer repeats the page title as text.
    await expect(page.getByRole("heading", { name: /this area is for staff/i })).toBeVisible();
    // And none of the back-office chrome leaked while deciding.
    await expect(page.getByRole("link", { name: /inventory/i })).toHaveCount(0);
  });

  test("a signed-out visitor is sent to sign in and brought back", async ({ page }) => {
    await page.goto("/admin");

    await expect(page).toHaveURL(/\/login\?next=%2Fadmin|\/login\?next=\/admin/);
  });

  test("an administrator reaches the back office and its screens", async ({ page }) => {
    await signIn(page, ADMIN, "/admin");

    // The overview is headed with the day, such as "Saturday, 26 December".
    await expect(page.getByRole("heading", { level: 1, name: /^(mon|tues|wednes|thurs|fri|satur|sun)day\b/i })).toBeVisible();

    // The staff screen is administrator-only, mirroring what the API enforces.
    await page.getByRole("link", { name: /^staff$/i }).click();
    await expect(page.getByRole("heading", { name: /^staff$/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /send invitation/i })).toBeVisible();
  });

  test("the inventory screen lists the stock from the API", async ({ page }) => {
    // Its unit tests used a row shape the API does not send, and the screen
    // crashed on the real one (fixed before PR #36 merged).
    await signIn(page, ADMIN, "/admin/inventory");

    await expect(page.getByRole("heading", { level: 1, name: "Inventory" })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("button", { name: /restock/i }).first()).toBeVisible();
    await expect(page.getByText(/something went wrong/i)).toHaveCount(0);
  });

  test("a delivery is recorded from the inventory screen, against the real API", async ({ page }) => {
    // Restock is addressed by product slug, which the inventory list did not
    // send until backend PR #55: every restock from this screen failed.
    await signIn(page, ADMIN, "/admin/inventory");
    await expect(page.getByRole("heading", { level: 1, name: "Inventory" })).toBeVisible({ timeout: 20_000 });

    await page.getByRole("button", { name: /restock/i }).first().click();
    const quantity = page.getByRole("textbox", { name: /how many .+ arrived/i });
    await expect(quantity).toBeFocused();
    await quantity.fill("1");
    await page.getByRole("button", { name: "Record delivery" }).click();

    await expect(page.getByText(/^Added 1 to .+\.$/)).toBeVisible();
    // Not `role=alert`: Next's route announcer is one too.
    await expect(page.getByText(/could not restock|not found/i)).toHaveCount(0);
  });

  test("the products screen marks what still has no photograph", async ({ page }) => {
    // The catalogue shipped with eighteen real products and no images at all.
    // This badge is the reason somebody opens the screen.
    await signIn(page, ADMIN, "/admin/products");

    await expect(page.getByRole("heading", { level: 1, name: "Products and photos" })).toBeVisible();
    await expect(page.getByRole("searchbox", { name: "Search products" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Products" }).getByText("No photo").first()).toBeVisible();
  });
});

test.describe("delivery, end to end", () => {
  // Delivery is hidden while the driver app is suspended (owner, 15 December
  // 2026; SUSPENDED_SCREENS). This journey also predates the driver redesign
  // (Phase 8 report §6) and is a cleanup candidate.
  test.skip(true, "Delivery is hidden while the driver app is suspended.");
  /**
   * The journey that had never been driven through a browser.
   *
   * Builds its own order through the API — a customer can do that, so it is
   * not cheating — then walks it through dispatch and the driver's phone.
   */
  test("an order goes from packed, onto a van, to a doorstep", async ({ page, request }) => {
    // ── A real order, placed the way a customer would ───────────────────────
    const email = `e2e-delivery-${Date.now()}@example.com`;
    const session = `e2e-${Date.now()}`;

    const products = await request.get(`${API}/products/?page_size=1`);
    const product = (await products.json()).data.results[0];
    expect(product, "the catalogue must be seeded").toBeTruthy();

    await request.post(`${API}/cart/items/`, {
      headers: { "X-Cart-Session": session },
      // `product_slug`, not an id — checked against the serializer.
      data: { product_slug: product.slug, quantity: 1 },
    });

    const placed = await request.post(`${API}/checkout/orders/`, {
      headers: { "X-Cart-Session": session, "Idempotency-Key": session },
      data: {
        email,
        payment_method: "COD",
        accept_terms: true,
        shipping_address: {
          recipient_name: "Ada Okoro",
          street: "22 Awolowo Road",
          city: "Lagos",
          state: "Lagos",
          phone: "08039876543",
          country: "NG",
        },
      },
    });
    expect(placed.status(), await placed.text()).toBe(201);
    const orderNumber = (await placed.json()).data.order_number;

    // ── Staff pick and pack it ─────────────────────────────────────────────
    //
    // Through the API, not the browser. The status control on the orders
    // screen has its own test — including that an illegal transition shows the
    // server's refusal — and driving it here means three page loads, three
    // debounced searches and three re-renders before reaching the part that
    // has no coverage at all. This spec exists for dispatch and the driver.
    const signedIn = await request.post(`${API}/auth/login/`, {
      data: { email: ADMIN, password: PASSWORD },
    });
    const token = (await signedIn.json()).data.access_token;
    const asStaff = { Authorization: `Bearer ${token}` };

    for (const status of ["CONFIRMED", "PROCESSING", "PACKED"]) {
      const moved = await request.post(`${API}/staff/orders/${orderNumber}/status/`, {
        headers: asStaff,
        data: { status },
      });
      expect(moved.status(), await moved.text()).toBe(200);
    }

    // The stock as it stands with this order reserved: delivery with the cash
    // collected must take it off the shelf for good (spec 18 CD-1).
    const stock = async () => {
      const response = await request.get(`${API}/staff/inventory/?search=${product.slug}`, {
        headers: asStaff,
      });
      const body = (await response.json()).data;
      const rows = (Array.isArray(body) ? body : body.results) as Array<{
        product_slug: string;
        quantity_on_hand: number;
        quantity_reserved: number;
      }>;
      const row = rows.find((r) => r.product_slug === product.slug)!;
      return { onHand: row.quantity_on_hand, reserved: row.quantity_reserved };
    };
    const reservedStock = await stock();

    // ── Dispatch: plan a run, load it, send it out ──────────────────────────
    //
    // Signed in *to* the screen rather than navigating there afterwards. A
    // `page.goto` is a fresh document load, which discards the in-memory
    // access token — recoverable from the refresh cookie, but only once, and
    // racing it makes the failure look like a missing heading.
    await signIn(page, ADMIN, "/admin/delivery");
    await expect(page.getByRole("heading", { name: /^delivery$/i })).toBeVisible();

    await page.getByLabel("Driver").selectOption({ index: 1 });
    await page.getByRole("button", { name: /plan run/i }).click();
    await expect(page.getByText(/run planned/i)).toBeVisible();

    // An inline form since BO-3, not a browser prompt.
    await page.getByRole("button", { name: /load an order/i }).first().click();
    const load = page.getByRole("form", { name: /load an order/i });
    await load.getByLabel(/order number/i).fill(orderNumber);
    await load.getByRole("button", { name: "Load order" }).click();
    await expect(page.getByText(new RegExp(`${orderNumber} loaded`, "i"))).toBeVisible();

    await page.getByRole("button", { name: /start run/i }).first().click();
    await expect(page.getByText(/the van has left/i)).toBeVisible();

    // Starting the run ships the order — and records a despatch, because
    // `transition_order` refuses SHIPPED without one.
    const shipped = await request.get(`${API}/orders/${orderNumber}/?email=${email}`);
    expect((await shipped.json()).data.status).toBe("SHIPPED");

    // ── The driver, on a phone, at the gate ─────────────────────────────────
    //
    // Cookies cleared rather than signing out through the UI. The sign-out
    // button lives inside a closed account menu, so looking for it directly
    // waits for something that will never appear — and `.catch()` on the click
    // swallows the rejection only *after* the whole test timeout has gone.
    // Signing out is covered by `signed-in.spec.ts`; this test is about the
    // round.
    await page.context().clearCookies();

    await signIn(page, DRIVER, "/driver");

    await expect(page.getByRole("heading", { name: /my round/i })).toBeVisible();

    // Scoped to *this* order's card, not the first thing on the round.
    // Earlier runs leave their own stops behind, all to the same address, so
    // an unscoped selector both trips strict mode and — worse, if it did not —
    // would mark somebody else's parcel delivered.
    const stop = page.locator("article").filter({ hasText: orderNumber });
    await expect(stop).toBeVisible();
    // The address is on the card: a driver at the wheel cannot look an order up.
    await expect(stop.getByText(/22 Awolowo Road/)).toBeVisible();

    // A cash order: the card says how much to collect (spec 18 CD-4).
    await expect(stop.getByText(/^Collect ₦[\d,]+\.\d{2} cash$/)).toBeVisible();

    // An inline form since BO-3, not a browser prompt. Without the tick that
    // the cash was collected, nothing is sent.
    await stop.getByRole("button", { name: /^delivered$/i }).click();
    const received = stop.getByRole("form", { name: /who took/i });
    await received.getByRole("textbox").fill("Ada Okoro");
    await received.getByRole("button", { name: "Mark as delivered" }).click();
    await expect(received.getByText(/tick that you collected/i)).toBeVisible();

    await received.getByRole("checkbox", { name: /^I collected ₦/ }).check();
    await received.getByRole("button", { name: "Mark as delivered" }).click();
    await expect(stop.getByText(/received by ada okoro/i)).toBeVisible();
    // Earlier local runs can leave rounds of their own on screen.
    await expect(page.getByText(/^Cash collected: ₦/).first()).toBeVisible();

    // ── Delivered and paid, because the stop said so ────────────────────────
    const delivered = await request.get(`${API}/orders/${orderNumber}/?email=${email}`);
    const order = (await delivered.json()).data;
    expect(order.status).toBe("DELIVERED");
    expect(order.payment_status).toBe("PAID");

    // The stock left for good: on hand down by one, nothing still held for it.
    expect(await stock()).toEqual({
      onHand: reservedStock.onHand - 1,
      reserved: reservedStock.reserved - 1,
    });
  });

  test("a driver cannot reach dispatch", async ({ page }) => {
    // A driver is not staff. If this leaked, whoever picked up the delivery
    // phone would have the order queue and the customer list.
    await signIn(page, DRIVER, "/admin/delivery");

    // As a heading: WebKit's route announcer repeats the page title as text.
    await expect(page.getByRole("heading", { name: /this area is for staff/i })).toBeVisible();
  });
});
