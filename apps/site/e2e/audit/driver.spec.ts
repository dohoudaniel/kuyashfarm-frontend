import { test as base, expect, type Browser, type Page } from "@playwright/test";

import { api, call } from "./api";
import { auditPassword, persona, signIn, signInWithCode } from "./personas";
import { guestCashOrder } from "./shop";
import { AUDIT_ADMIN_URL, AUDIT_DRIVER_URL as DRIVER, AUDIT_SITE_URL } from "./stack";

/**
 * Area H, the driver app (spec 25 §5, spec 23 decisions 2 and 3; walked 12 December 2026).
 *
 * Needs the site, the admin and driver apps (guide section 8) and `seed_audit`.
 * Each run builds its own round through the admin API: six guest cash orders,
 * one of them paid at the office, packed and loaded onto a run for the driver
 * persona, which is then started. The tests work through it in order, so the
 * file runs serially; the shared personas are left as they were.
 *
 * Open findings are `test.fail`: P8-H-2 to P8-H-4 in FINDINGS.md. P8-H-1 (a
 * waiting tap retried on a timer) and P8-H-5 (the route-line redesign) are
 * fixed and are ordinary tests.
 */

const stamp = Date.now();
const runName = `Audit drive ${stamp}`;

type Round = { runId: string; orders: string[] };

const test = base.extend<object, { adminPage: Page; round: Round; driverPage: Page }>({
  adminPage: [
    async ({ browser }, use) => {
      const context = await browser.newContext({ baseURL: AUDIT_SITE_URL, storageState: { cookies: [], origins: [] } });
      const page = await context.newPage();
      await signInWithCode(page, "admin", `${AUDIT_ADMIN_URL}/`);
      await expect(page).toHaveURL(`${AUDIT_ADMIN_URL}/`, { timeout: 20_000 });
      await use(page);
      await context.close();
    },
    { scope: "worker", timeout: 90_000 },
  ],
  round: [
    async ({ browser, adminPage }, use) => {
      await use(await buildRound(browser, adminPage));
    },
    { scope: "worker", timeout: 180_000 },
  ],
  driverPage: [
    async ({ browser, round }, use) => {
      void round;
      const context = await browser.newContext({
        baseURL: AUDIT_SITE_URL,
        storageState: { cookies: [], origins: [] },
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      });
      const page = await context.newPage();
      await signIn(page, persona("driver"), auditPassword(), `${DRIVER}/`);
      await expect(page).toHaveURL(`${DRIVER}/`, { timeout: 20_000 });
      await use(page);
      await context.close();
    },
    { scope: "worker", timeout: 90_000 },
  ],
});

/** Today on the farm, as the driver app reckons it. */
const farmToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());

async function ok(response: Promise<import("@playwright/test").APIResponse>, what: string) {
  const answer = await response;
  expect(answer.ok(), `${what}: ${answer.status()} ${await answer.text()}`).toBe(true);
  return ((await answer.json()) as { data: Record<string, unknown> }).data;
}

/** Six packed guest orders on a started run for the driver persona; the second is paid. */
async function buildRound(browser: Browser, admin: Page): Promise<Round> {
  const orders: string[] = [];
  for (let n = 0; n < 6; n++) {
    const context = await browser.newContext({ baseURL: AUDIT_SITE_URL, storageState: { cookies: [], origins: [] } });
    orders.push(await guestCashOrder(await context.newPage(), `audit-guest-${stamp}-drive${n}@kuyashfarms.test`));
    await context.close();
  }
  for (const number of orders) {
    const order = await api<{ status: string; grand_total: string }>(admin, `/staff/orders/${number}/`);
    const steps = { PENDING: ["CONFIRMED", "PROCESSING", "PACKED"], CONFIRMED: ["PROCESSING", "PACKED"], PROCESSING: ["PACKED"] }[
      order.status
    ] ?? [];
    for (const status of steps) await ok(call(admin, "POST", `/staff/orders/${number}/status/`, { status }), `${number} ${status}`);
    if (number === orders[1]) {
      await ok(call(admin, "POST", `/staff/orders/${number}/record-cash/`, { amount: order.grand_total }), `${number} paid`);
    }
  }
  const drivers = await api<{ id: string; full_name: string }[]>(admin, "/staff/drivers/");
  const danjuma = drivers.find((entry) => entry.full_name === "Danjuma Driver")!;
  const run = await ok(
    call(admin, "POST", "/staff/delivery-runs/", { scheduled_for: farmToday(), name: runName, driver: danjuma.id }),
    "plan",
  );
  for (const number of orders) await ok(call(admin, "POST", `/staff/delivery-runs/${run.id}/stops/`, { order_number: number }), `load ${number}`);
  await ok(call(admin, "POST", `/staff/delivery-runs/${run.id}/start/`), "start");
  return { runId: run.id as string, orders };
}

const card = (page: Page) => page.getByRole("region", { name: "Current stop" });
const sheet = (page: Page) => page.getByRole("dialog");
const doneRow = (page: Page, number: string) => page.getByRole("list", { name: "Done" }).getByRole("listitem").filter({ hasText: number });

/** The driver's page on this file's run. */
async function onTheRound(page: Page) {
  await page.goto(`${DRIVER}/`);
  const runs = page.getByRole("navigation", { name: "Today's runs" });
  // The run picker is a native select, shown only when the driver has more than one run today.
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 20_000 });
  const picker = runs.getByRole("combobox");
  if (await picker.count()) {
    const label = await picker.locator("option", { hasText: runName }).textContent();
    await picker.selectOption({ label: label! });
  }
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(runName);
}

test.describe.configure({ mode: "serial", timeout: 120_000 });

test("the run: stops in route order, the first in hand, cash to collect", async ({ driverPage: page, round }) => {
  await onTheRound(page);
  await expect(card(page)).toContainText(round.orders[0]!);
  await expect(card(page)).toContainText("Collect in cash");
  await expect(card(page).getByRole("link", { name: /Directions/ })).toHaveAttribute("href", /maps/);
  await expect(page.getByRole("list", { name: "Still to go" }).getByRole("listitem")).toHaveCount(5);
  await expect(page.getByText(/0 of 6/)).toBeVisible();
});

test("any stop still to go can be taken next", async ({ driverPage: page, round }) => {
  await onTheRound(page);
  await page.getByRole("list", { name: "Still to go" }).getByRole("button").filter({ hasText: "Paid" }).click();
  await expect(card(page)).toContainText(round.orders[1]!);
  await expect(card(page)).not.toContainText("Collect in cash");
  await page.getByRole("list", { name: "Still to go" }).getByRole("button").first().click();
  await expect(card(page)).toContainText(round.orders[0]!);
});

test("delivered with cash: a name and the cash are asked for, never assumed", async ({ driverPage: page, round }) => {
  await onTheRound(page);
  await page.getByRole("button", { name: "Delivered" }).click();
  await expect(sheet(page).getByRole("heading", { name: "Who took it?" })).toBeVisible();
  await sheet(page).getByRole("button", { name: "Mark as delivered" }).click();
  await expect(sheet(page).getByRole("alert")).toBeVisible();
  await sheet(page).getByRole("textbox").fill("Audit Gatekeeper");
  await sheet(page).getByRole("button", { name: "Mark as delivered" }).click();
  await expect(sheet(page).getByRole("alert")).toContainText(/cash|collected/i);
  await sheet(page).getByRole("checkbox", { name: /I collected ₦/ }).check();
  await sheet(page).getByRole("button", { name: "Mark as delivered" }).click();
  await expect(doneRow(page, round.orders[0]!)).toContainText("received by Audit Gatekeeper");
  await expect(doneRow(page, round.orders[0]!)).toContainText("Sent");
  await expect(page.getByText(/1 of 6/)).toBeVisible();
});

test("delivered, already paid: no cash is asked for", async ({ driverPage: page, round }) => {
  await onTheRound(page);
  await expect(card(page)).toContainText(round.orders[1]!);
  await page.getByRole("button", { name: "Delivered" }).click();
  await expect(sheet(page).getByRole("checkbox")).toHaveCount(0);
  await sheet(page).getByRole("textbox").fill("Audit Neighbour");
  await sheet(page).getByRole("button", { name: "Mark as delivered" }).click();
  await expect(doneRow(page, round.orders[1]!)).toContainText("Sent");
});

test("couldn't deliver: a reason is required, and the stop is recorded as not delivered", async ({ driverPage: page, round }) => {
  await onTheRound(page);
  await page.getByRole("button", { name: "Couldn't deliver" }).click();
  await sheet(page).getByRole("button", { name: "Mark as not delivered" }).click();
  await expect(sheet(page).getByRole("alert")).toBeVisible();
  await sheet(page).getByRole("textbox").fill("Gate locked, nobody answered");
  await sheet(page).getByRole("button", { name: "Mark as not delivered" }).click();
  await expect(doneRow(page, round.orders[2]!)).toContainText("Not delivered: Gate locked, nobody answered");
});

test("offline: a tap waits on the phone and is sent when the signal returns", async ({ driverPage: page, round }) => {
  await onTheRound(page);
  await page.context().setOffline(true);
  await expect(page.getByText(/^Offline/)).toBeVisible();
  await page.getByRole("button", { name: "Delivered" }).click();
  await sheet(page).getByRole("textbox").fill("Audit Offline");
  await sheet(page).getByRole("checkbox").check();
  await sheet(page).getByRole("button", { name: "Mark as delivered" }).click();
  await expect(doneRow(page, round.orders[3]!)).toContainText("Waiting to send");
  await expect(page.getByText("Offline · 1 to send")).toBeVisible();

  await page.context().setOffline(false);
  await expect(doneRow(page, round.orders[3]!)).toContainText("Sent", { timeout: 20_000 });
  await expect(page.getByText("All sent")).toBeVisible();
});

test("the run and a waiting tap survive a reload with no signal", async ({ driverPage: page, round }) => {
  await onTheRound(page);
  await page.context().setOffline(true);
  await page.getByRole("button", { name: "Delivered" }).click();
  await sheet(page).getByRole("textbox").fill("Audit Reload");
  await sheet(page).getByRole("checkbox").check();
  await sheet(page).getByRole("button", { name: "Mark as delivered" }).click();
  await page.reload();
  await expect(page.getByText(/Saved on this phone at/)).toBeVisible();
  await expect(doneRow(page, round.orders[4]!)).toContainText("Waiting to send");
});

test("P8-H-1 (fixed): a waiting tap is sent when the signal returns, even if the phone never said it was offline", async ({ driverPage: page, round }) => {
  // After the reload above the browser reports itself online while nothing gets
  // through, as a phone on a weak connection does, and no "online" event follows.
  await page.context().setOffline(false);
  await expect(doneRow(page, round.orders[4]!)).toContainText("Sent", { timeout: 30_000 });
});

test("signing out with a tap unsent warns first; a tap the office refuses can be removed", async ({ driverPage: page, adminPage, round }) => {
  await onTheRound(page);
  await page.context().setOffline(true);
  await page.getByRole("button", { name: "Delivered" }).click();
  await sheet(page).getByRole("textbox").fill("Audit Refused");
  await sheet(page).getByRole("checkbox").check();
  await sheet(page).getByRole("button", { name: "Mark as delivered" }).click();
  await expect(doneRow(page, round.orders[5]!)).toContainText("Waiting to send");

  await page.getByRole("button", { name: /Sign out/ }).click();
  const warning = page.getByRole("dialog", { name: "Sign out?" });
  await expect(warning).toContainText("1 tap has not been sent");
  // Cancel has focus, so Escape closes the warning without signing out.
  await expect(warning.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(warning).toHaveCount(0);

  // Meanwhile the office records the cash itself, so a tap that also claims it is refused.
  const order = await api<{ grand_total: string }>(adminPage, `/staff/orders/${round.orders[5]}/`);
  await ok(call(adminPage, "POST", `/staff/orders/${round.orders[5]}/record-cash/`, { amount: order.grand_total }), "cash at the office");
  await page.context().setOffline(false);
  await expect(doneRow(page, round.orders[5]!)).toContainText("Not sent", { timeout: 20_000 });
  await doneRow(page, round.orders[5]!).getByRole("button", { name: "Remove" }).click();
  await page.getByRole("button", { name: "Remove tap" }).click();
  await expect(doneRow(page, round.orders[5]!)).toHaveCount(0);

  // The stop is back in hand, now paid: deliver it, so the run finishes.
  await expect(card(page)).toContainText(round.orders[5]!);
  await expect(card(page)).not.toContainText("Collect in cash");
  await page.getByRole("button", { name: "Delivered" }).click();
  await sheet(page).getByRole("textbox").fill("Audit Second Try");
  await sheet(page).getByRole("button", { name: "Mark as delivered" }).click();
  await expect(doneRow(page, round.orders[5]!)).toContainText("Sent");
  await expect(page.getByText(/Run finished|Every stop is done/)).toBeVisible();
});

test("P8-H-5: the run fits a phone without scrolling sideways", async ({ driverPage: page }) => {
  for (const width of [390, 360, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await onTheRound(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${width} px`).toBeLessThanOrEqual(0);
  }
});

test.afterEach(async ({ driverPage }) => {
  await driverPage.setViewportSize({ width: 390, height: 844 });
});

test.fail("P8-H-2: a driver is never out on two runs at once", async ({ driverPage: page }) => {
  const runs = await api<{ name: string; status: string }[]>(page, "/delivery/my-runs/");
  expect(runs.filter((entry) => entry.status === "OUT").length).toBeLessThanOrEqual(1);
});

test.fail("P8-H-3: the driver's runs are today's and those still open, not every run ever", async ({ driverPage: page }) => {
  const runs = await api<{ scheduled_for: string; status: string }[]>(page, "/delivery/my-runs/");
  const today = farmToday();
  expect(runs.filter((entry) => entry.status === "COMPLETED" && entry.scheduled_for < today)).toEqual([]);
});

test.fail("P8-H-4: another driver's stop answers 404, as the code says it should", async ({ browser, driverPage }) => {
  // A stop already delivered on this file's run, so a wrong answer changes nothing.
  const runs = await api<{ name: string; stops: { id: string; status: string }[] }[]>(driverPage, "/delivery/my-runs/");
  const stop = runs.find((entry) => entry.name === runName)!.stops.find((entry) => entry.status === "DELIVERED")!;
  const context = await browser.newContext({ baseURL: AUDIT_SITE_URL, storageState: { cookies: [], origins: [] } });
  const other = await context.newPage();
  await signInWithCode(other, "admin-driver", `${DRIVER}/`);
  await expect(other).not.toHaveURL(/\/login/, { timeout: 20_000 });
  const answer = await call(other, "POST", `/delivery/stops/${stop.id}/failed/`, { reason: "audit" });
  await context.close();
  expect(answer.status()).toBe(404);
});
