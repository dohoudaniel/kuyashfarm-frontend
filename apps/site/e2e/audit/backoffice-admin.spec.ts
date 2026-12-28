import { test as base, expect, type Browser, type Page } from "@playwright/test";

import { hydrated } from "../hydrated";
import { emailedSubjects } from "../verify-email";
import { api } from "./api";
import { tokenLinks } from "./mail";
import { signInWithCode } from "./personas";
import { customerCashOrder } from "./shop";
import { AUDIT_ADMIN_URL as ADMIN, AUDIT_SITE_URL, AUDIT_STAFF_URL as STAFF } from "./stack";

const DELIVERY_SUSPENDED = "Delivery is hidden while the driver app is suspended (owner, 15 December 2026; SUSPENDED_SCREENS).";

/**
 * Area F, the back office as an administrator (spec 25 §5; walked 11 December 2026).
 *
 * Needs the site and the admin app (guide section 8), `seed_audit`, and the
 * delivery rules the guide adds (its orders go to Nasarawa). The admin signs
 * in once, through two-factor, and every test reuses that page.
 *
 * Each run places four cash orders (one is cancelled, one refused, one delivered,
 * one left on a new planned run), plans a run, sends and withdraws an
 * invitation, and sends one that is accepted, which leaves a new staff account
 * (`audit-invite-<stamp>-accept`, without two-factor). The shared personas are
 * left as they were.
 *
 * Open findings are `test.fail`, and a fixed one becomes an ordinary test
 * (FINDINGS.md says which are fixed). Not here: P8-F-8 (needs a rule with its own threshold),
 * P8-F-9 and P8-F-10 (checked in the code; marking attendance would change a
 * shared persona's booking).
 */

const stamp = Date.now();

/**
 * The admin's page, signed in once per worker and shared by every test.
 *
 * The API keeps the access token in the page's memory and rotates the refresh
 * cookie on each use, so a saved session cannot be handed to fresh contexts:
 * the first one to refresh would void the others'.
 */
const test = base.extend<object, { adminPage: Page }>({
  adminPage: [
    async ({ browser }, use) => {
      const context = await browser.newContext({ baseURL: AUDIT_SITE_URL });
      const page = await context.newPage();
      await signInWithCode(page, "admin", `${ADMIN}/`);
      await expect(page).toHaveURL(`${ADMIN}/`, { timeout: 20_000 });
      await use(page);
      await context.close();
    },
    { scope: "worker", timeout: 90_000 },
  ],
});

/** A new customer's cash order, placed in a context of its own. */
async function newCashOrder(browser: Browser, tag: string): Promise<{ number: string; email: string }> {
  const email = `audit-guest-${stamp}-${tag}@kuyashfarms.test`;
  const context = await browser.newContext({ baseURL: AUDIT_SITE_URL, storageState: { cookies: [], origins: [] } });
  const number = await customerCashOrder(await context.newPage(), email);
  await context.close();
  return { number, email };
}

const dialog = (page: Page) => page.getByRole("dialog");

/** Bananas that can be sold, from the staff inventory: the public product's figure is capped. */
async function bananasFree(page: Page): Promise<number> {
  type Stock = { results: { product_slug: string; quantity_available: number }[] };
  const { results } = await api<Stock>(page, "/staff/inventory/?search=Bananas");
  return results.find((item) => item.product_slug === "bananas")!.quantity_available;
}

test.describe.configure({ timeout: 120_000 });

// The page is shared, so a phone-sized test must not leave the next one on a phone.
test.afterEach(async ({ adminPage }) => {
  await adminPage.setViewportSize({ width: 1280, height: 720 });
});

test("overview: today's sections are there", async ({ adminPage: page }) => {
  await page.goto(`${ADMIN}/`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  for (const section of [/orders to pack/i, /running low/i, /waiting on you/i]) {
    // The menu holds the same words for screen readers, hidden.
    await expect(page.getByText(section).filter({ visible: true }).first()).toBeVisible();
  }
  await expect(page.getByText(/taken so far/)).toBeVisible();
});

test("orders: a tab from the address, and search narrows to one order", async ({ adminPage: page }) => {
  await page.goto(`${ADMIN}/orders?tab=failed`);
  await expect(page.getByRole("button", { name: /^Payment failed/ })).toHaveAttribute("aria-pressed", "true");

  await page.goto(`${ADMIN}/orders`);
  const first = (await page.getByRole("link", { name: /^KF-/ }).first().textContent())!.trim();
  await page.getByPlaceholder("Order number, name or email").fill(first);
  await expect(page.getByRole("link", { name: /^KF-/ })).toHaveCount(1);
  await expect(page.getByRole("link", { name: first })).toBeVisible();
});

test("an order from placed to delivered: pack, cash, refund, courier, delivered", async ({ adminPage: page, browser }) => {
  const { number, email } = await newCashOrder(browser, "life");
  await page.goto(`${ADMIN}/orders/${number}`);

  await page.getByRole("button", { name: "Start packing" }).click();
  await page.getByRole("button", { name: "Mark packed" }).click();
  await expect(page.getByRole("button", { name: /ship by courier/i })).toBeVisible();

  await page.getByRole("button", { name: /record cash/i }).click();
  await dialog(page).getByRole("button", { name: /^Record ₦/ }).click();
  await expect(page.getByText(`${number} is paid`)).toBeVisible();

  // More than was paid is refused; part of it goes through.
  await page.getByRole("button", { name: /^Refund/ }).click();
  await dialog(page).getByLabel("Amount (₦)").fill("999999");
  await dialog(page).getByLabel(/^Reason/).fill("Audit: over-refund check");
  await dialog(page).getByRole("button", { name: "Refund ₦999,999.00", exact: true }).click();
  await expect(dialog(page).getByText(/remains refundable/)).toBeVisible();
  await dialog(page).getByLabel("Amount (₦)").fill("1000");
  await dialog(page).getByRole("button", { name: "Refund ₦1,000.00", exact: true }).click();
  await expect(page.getByText(`₦1,000.00 recorded as given back in cash on ${number}.`)).toBeVisible();

  // A script address is not a tracking link.
  await page.getByRole("button", { name: /ship by courier/i }).click();
  await dialog(page).getByLabel(/^Carrier/).fill("GIG Logistics");
  await dialog(page).getByLabel(/^Tracking number/).fill(`AUD-${stamp}`);
  await dialog(page).getByLabel("Tracking link (optional)").fill("javascript:alert(document.cookie)");
  await dialog(page).getByRole("button", { name: "Record and mark shipped" }).click();
  await expect(dialog(page).getByText("Enter a valid URL.")).toBeVisible();
  await dialog(page).getByLabel("Tracking link (optional)").fill(`https://giglogistics.example/track/AUD-${stamp}`);
  await dialog(page).getByRole("button", { name: "Record and mark shipped" }).click();
  await expect(page.getByText(`${number} is shipped.`)).toBeVisible();
  await expect.poll(() => emailedSubjects(email)).toContain(`Order ${number} is on its way`);

  await page.getByRole("button", { name: "Mark delivered" }).click();
  await expect(page.getByText(`${number} is now delivered.`)).toBeVisible();
});

test("an order refused at the door is cancelled and its goods go back on sale (A4 BIZ-5)", async ({ adminPage: page, browser }) => {
  const { number, email } = await newCashOrder(browser, "refused");
  const before = await bananasFree(page);
  await page.goto(`${ADMIN}/orders/${number}`);
  await expect(page.getByRole("button", { name: "Refused at the door…" })).toHaveCount(0);
  await page.getByRole("button", { name: "Start packing" }).click();
  await page.getByRole("button", { name: "Mark packed" }).click();
  await page.getByRole("button", { name: /ship by courier/i }).click();
  await dialog(page).getByLabel(/^Carrier/).fill("GIG Logistics");
  await dialog(page).getByLabel(/^Tracking number/).fill(`AUD-${stamp}-R`);
  await dialog(page).getByRole("button", { name: "Record and mark shipped" }).click();

  await page.getByRole("button", { name: "Refused at the door…" }).click();
  await dialog(page).getByLabel(/^Why/).fill("Audit: changed their mind");
  await dialog(page).getByRole("radio", { name: /can be sold again/ }).check();
  await dialog(page).getByRole("button", { name: "Record and cancel the order" }).click();
  await expect(page.getByText(`${number} was refused at the door and is cancelled.`)).toBeVisible();
  await expect(page.getByText(/This order was cancelled/)).toBeVisible();
  await expect(page.getByRole("button", { name: /record cash/i })).toHaveCount(0);
  expect(await bananasFree(page)).toBe(before + 1);

  await expect.poll(() => emailedSubjects(email).filter((subject) => /cancel/i.test(subject)).length).toBe(1);
});

test("cancelling an order releases the stock it held", async ({ adminPage: page, browser }) => {
  const { number } = await newCashOrder(browser, "cancel");
  const before = await bananasFree(page);

  await page.goto(`${ADMIN}/orders/${number}`);
  await page.getByRole("button", { name: "Cancel order" }).click();
  await dialog(page).getByRole("button", { name: "Cancel order" }).click();
  await expect(page.getByText(`${number} is cancelled.`)).toBeVisible();

  expect(await bananasFree(page)).toBe(before + 1);
});

test("delivery: a run refuses a cancelled order and will not leave with one unpacked", async ({ adminPage: page, browser }) => {
  test.skip(true, DELIVERY_SUSPENDED);
  const { number } = await newCashOrder(browser, "run");
  const cancelled = await api<{ results: { order_number: string }[] }>(page, "/staff/orders/?status=CANCELLED");
  test.skip(cancelled.results.length === 0, "No cancelled order on this stack.");

  await page.goto(`${ADMIN}/delivery`);
  const name = `Audit run ${stamp}`;
  await page.getByLabel("Name (optional)").fill(name);
  await page.getByRole("button", { name: "Plan run" }).click();
  await expect(page.getByText(/Run planned/)).toBeVisible();

  const run = page.locator("section").filter({ has: page.getByRole("heading", { name: new RegExp(name) }) });
  await run.getByRole("button", { name: "Load an order" }).click();
  await run.getByLabel("Order number").fill(cancelled.results[0]!.order_number);
  await run.getByRole("button", { name: "Load order" }).click();
  await expect(page.getByText(/is not ready to go out \(it is cancelled\)/)).toBeVisible();

  await run.getByRole("button", { name: "Load an order" }).click();
  await run.getByLabel("Order number").fill(number);
  await run.getByRole("button", { name: "Load order" }).click();
  await expect(page.getByText(`${number} loaded.`)).toBeVisible();

  await run.getByRole("combobox").selectOption({ label: "Danjuma Driver — LAG-101-AUD" });
  await expect(run.getByRole("button", { name: "Start run" })).toBeEnabled();
  await run.getByRole("button", { name: "Start run" }).click();
  await expect(page.getByText("1 order on this run is not packed yet.")).toBeVisible();
});

test("products: a bulk price above the retail price is refused", async ({ adminPage: page }) => {
  await page.goto(`${ADMIN}/products`);
  await page.getByRole("button", { name: /^Bananas/ }).click();
  await page.getByLabel("From quantity").fill("100");
  await page.getByLabel("Price each (₦)").fill("9000");
  await page.getByRole("button", { name: "Add tier" }).click();
  await expect(page.getByText(/A bulk price must be below the base price/)).toBeVisible();
});

test("categories: one with products in it cannot be deleted", async ({ adminPage: page }) => {
  await page.goto(`${ADMIN}/categories`);
  await page.getByRole("button", { name: "Delete Fishery" }).click();
  await dialog(page).getByRole("button", { name: "Delete category" }).click();
  await expect(page.getByText(/Products are still in this category/)).toBeVisible();
});

test("inventory: the stock history adds up to the count on hand", async ({ adminPage: page }) => {
  await page.goto(`${ADMIN}/inventory`);
  await page.getByRole("row", { name: /Bananas/ }).getByRole("button", { name: "History" }).click();
  await expect(dialog(page).getByText(/The ledger adds up to \d+, the count on hand\./)).toBeVisible();
});

test("users: reactivate and deactivate again, with a reason", async ({ adminPage: page }) => {
  await page.goto(`${ADMIN}/users`);
  await page.getByLabel("Search users").fill("audit-deactivated");
  await page.getByRole("button", { name: /Dele Deactivated/ }).click();
  await dialog(page).getByRole("button", { name: "Reactivate account" }).click();
  await dialog(page).getByRole("button", { name: "Deactivate account" }).click();
  await dialog(page).getByLabel(/Reason/).fill("Audit: restore the deactivated persona");
  await dialog(page).getByRole("button", { name: "Confirm deactivation" }).click();
  await expect(dialog(page).getByText("Deactivated", { exact: true })).toBeVisible();
});

/** Press "Show more" until the list is whole (P8-F-13). */
async function showAll(page: Page) {
  const more = page.getByRole("button", { name: "Show more" });
  while (await more.isVisible()) {
    await more.click();
    await expect(page.getByRole("button", { name: "Loading…" })).toHaveCount(0);
  }
}

test("applications: a rejection needs a reason", async ({ adminPage: page }) => {
  await page.goto(`${ADMIN}/applications`);
  // Every audit run adds applications, so the seeded one moves down the list.
  await expect(page.getByText(/^\d+ of \d+ shown\.$/)).toBeVisible();
  await showAll(page);
  const row = page.locator("tbody").filter({ hasText: "Ada Applicant Foods Ltd" });
  await row.getByRole("button", { name: "Reject" }).click();
  await row.getByRole("button", { name: "Reject application" }).click();
  await expect(row.getByText("Say why. The applicant is sent this reason.")).toBeVisible();
  await row.getByRole("button", { name: "Cancel" }).click();
});

test("P8-F-13 (fixed): every application can be reached from the list", async ({ adminPage: page }) => {
  await page.goto(`${ADMIN}/applications`);
  const line = page.getByText(/^\d+ of \d+ shown\.$/);
  await expect(line).toBeVisible();
  await showAll(page);
  const [shown, total] = (await line.textContent())!.match(/\d+/g)!.map(Number);
  expect(shown).toBe(total);
  await expect(page.locator("tbody")).toHaveCount(total!);
});

test("staff: an invitation is sent and withdrawn", async ({ adminPage: page }) => {
  const email = `audit-invite-${stamp}@kuyashfarms.test`;
  await page.goto(`${ADMIN}/staff`);
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByText(`Invitation sent to ${email}.`)).toBeVisible();
  await expect.poll(() => emailedSubjects(email).length).toBeGreaterThan(0);

  await page.getByRole("row", { name: new RegExp(email) }).getByRole("button", { name: "Withdraw" }).click();
  await dialog(page).getByRole("button", { name: "Withdraw invitation" }).click();
  await expect(page.getByText("Invitation withdrawn. The link no longer works.")).toBeVisible();
});

test("staff: an invitation is accepted, and the new person reaches the staff app", async ({ adminPage: page, browser }) => {
  const email = `audit-invite-${stamp}-accept@kuyashfarms.test`;
  const password = `Invite-Audit-${stamp % 10_000}!`;
  await page.goto(`${ADMIN}/staff`);
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByText(`Invitation sent to ${email}.`)).toBeVisible();
  await expect.poll(() => tokenLinks(email, "/accept-invitation").length).toBeGreaterThan(0);
  const link = tokenLinks(email, "/accept-invitation").at(-1)!;

  // The invitee has no account and nobody is signed in on their browser.
  const context = await browser.newContext({ baseURL: AUDIT_SITE_URL, storageState: { cookies: [], origins: [] } });
  const invitee = await context.newPage();
  await invitee.goto(link);
  await expect(invitee.getByRole("heading", { name: "Set up your back-office account" })).toBeVisible();
  await (await hydrated(invitee.locator("#full_name"))).fill("Audit Invitee");
  await invitee.locator("#password").fill(password);
  await invitee.locator("#confirm").fill(password);
  await invitee.getByRole("button", { name: "Create my account" }).click();
  await expect(invitee.getByRole("heading", { name: "Your account is ready" })).toBeVisible();

  // Accepting does not sign in: the person signs in, and lands in the staff app.
  await invitee.getByRole("link", { name: "Sign in" }).last().click();
  const form = invitee.locator("form:visible").filter({ has: invitee.locator("#password") });
  await (await hydrated(form.locator("#email"))).fill(email);
  await form.locator("#password").fill(password);
  await form.getByRole("button", { name: /^sign in$/i }).click();
  await expect(invitee).toHaveURL(new RegExp(`^${STAFF}/`), { timeout: 20_000 });
  await expect(invitee.getByRole("heading", { level: 1 })).toBeVisible();

  // The link works once. Signed in, they are asked only for a yes (AUTH-30).
  await invitee.goto(`${AUDIT_SITE_URL}${link}`);
  await (await hydrated(invitee.getByRole("button", { name: "Accept the invitation" }))).click();
  await expect(invitee.getByRole("alert").filter({ hasText: "That invitation has already been used." })).toBeVisible();
  await context.close();
});

test("tiers and states: a band whose maximum is below its minimum is refused", async ({ adminPage: page }) => {
  await page.goto(`${ADMIN}/distribution`);
  await page.getByLabel(/^Code/).first().fill(`AUDIT_${stamp}`);
  await page.getByLabel(/^Name/).first().fill("Audit bad band");
  await page.getByLabel(/^Fewest states/).fill("5");
  await page.getByLabel("Most states (empty for no limit)").fill("2");
  await page.getByRole("button", { name: "Add tier" }).click();
  await expect(page.getByText("The maximum cannot be below the minimum. Leave it empty for no limit.")).toBeAttached();
});

test("system: a test email reaches the mail folder", async ({ adminPage: page }) => {
  await page.goto(`${ADMIN}/system`);
  await expect(page.getByText("The database is up.", { exact: false })).toBeVisible();
  const before = emailedSubjects("audit-admin@kuyashfarms.test").length;
  await page.getByRole("button", { name: "Send me a test email" }).click();
  await expect(page.getByText(/Test email accepted by the provider/)).toBeVisible();
  await expect.poll(() => emailedSubjects("audit-admin@kuyashfarms.test").length).toBe(before + 1);
});

test("search: '/' focuses it, and people and orders are found", async ({ adminPage: page }) => {
  await page.goto(`${ADMIN}/orders`);
  await page.getByRole("heading", { name: "Orders", level: 1 }).waitFor();
  await page.keyboard.press("/");
  await expect(page.getByRole("combobox", { name: "Search the back office" })).toBeFocused();
  await page.keyboard.type("Chioma");
  await expect(page.getByText("audit-customer@kuyashfarms.test")).toBeVisible();
});

test("Delivery is hidden while the driver app is suspended: no menu link, no page", async ({ adminPage: page }) => {
  await page.goto(`${ADMIN}/`);
  await page.getByRole("heading", { level: 1 }).first().waitFor();
  await expect(page.getByRole("navigation", { name: "Back office" }).getByRole("link", { name: "Orders" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Delivery", exact: true })).toHaveCount(0);
  const response = await page.goto(`${ADMIN}/delivery`);
  expect(response?.status()).toBe(404);
});

test("every screen fits a 375 px phone", async ({ adminPage: page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const screens = ["/", "/orders", "/analytics", "/products", "/categories", "/inventory", "/users",
    "/applications", "/subscribers", "/academy", "/showcase", "/photos", "/blog", "/staff", "/distribution",
    "/settings", "/system"];
  for (const screen of screens) {
    await page.goto(`${ADMIN}${screen}`);
    await page.getByRole("heading", { level: 1 }).first().waitFor();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, screen).toBeLessThanOrEqual(0);
  }
});

test("P8-F-1 (fixed, BE #70): a price below the bulk tiers is refused", async ({ adminPage: page }) => {
  await page.goto(`${ADMIN}/products`);
  await page.getByRole("button", { name: /^Bananas/ }).click();
  // Once edited, the field is named "PriceChanged *", so the name may carry that marker.
  const price = page.getByRole("textbox", { name: /^Price(Changed)?( \*)?$/ });
  const original = await price.inputValue();
  try {
    await price.fill("3000");
    await page.getByRole("button", { name: "Save product" }).click();
    // The refusal is shown twice, in the form's banner and under the price field.
    await expect(page.getByRole("alert").filter({ hasText: /tier|bulk/i }).first()).toBeVisible({ timeout: 5_000 });
  } finally {
    // Saved or not, put the shared catalogue back as it was.
    if ((await price.inputValue()) !== original) {
      await price.fill(original);
      await page.getByRole("button", { name: "Save product" }).click();
      await expect(page.getByText("No unsaved changes")).toBeVisible();
    }
  }
});

test("P8-F-2 (fixed, BE #71): a fully refunded order nets to zero in revenue", async ({ adminPage: page }) => {
  type Overview = { gross_revenue: string; refunds: string; net_revenue: string };
  type Order = { grand_total: string; status: string };
  type Orders = { results: Order[]; next: string | null };
  /** The totals of every order with this payment status, across all pages. */
  async function totals(paymentStatus: string, skipCancelled: boolean): Promise<number> {
    let sum = 0;
    for (let page_ = 1; ; page_ += 1) {
      const orders = await api<Orders>(page, `/staff/orders/?payment_status=${paymentStatus}&page_size=100&page=${page_}`);
      for (const order of orders.results) {
        if (!(skipCancelled && order.status === "CANCELLED")) sum += Number(order.grand_total);
      }
      if (!orders.next) return sum;
    }
  }
  const overview = await api<Overview>(page, "/staff/analytics/overview/");
  // Gross is every naira taken: the earning orders (not cancelled) and the
  // orders refunded in full since. Net is gross less every refund, so a fully
  // refunded order adds its total to both and nets to zero.
  let earning = 0;
  for (const status of ["PAID", "PARTIALLY_REFUNDED", "REFUND_PENDING"]) earning += await totals(status, true);
  const refundedInFull = await totals("REFUNDED", false);
  expect(Number(overview.gross_revenue)).toBeCloseTo(earning + refundedInFull, 2);
  expect(Number(overview.net_revenue)).toBeCloseTo(Number(overview.gross_revenue) - Number(overview.refunds), 2);
});

test("P8-F-3: a driver can be linked to an account from the back office", async ({ adminPage: page }) => {
  test.skip(true, DELIVERY_SUSPENDED);
  await page.goto(`${ADMIN}/delivery`);
  await page.getByRole("button", { name: "Add driver" }).click();
  await expect(page.getByRole("heading", { name: "Add a driver" })).toBeVisible();
  await expect(page.getByLabel(/email/i)).toBeVisible({ timeout: 5_000 });
});

test("P8-F-4: on a phone, the back office offers sign-out", async ({ adminPage: page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`${ADMIN}/`);
  await page.getByRole("button", { name: "More" }).click();
  await expect(page.getByText("All screens")).toBeVisible();
  await expect(page.getByRole("button", { name: /sign out/i }).filter({ visible: true })).toBeVisible({ timeout: 5_000 });
});

test("P8-F-5: the users list reaches past its first page", async ({ adminPage: page }) => {
  await page.goto(`${ADMIN}/users`);
  const line = page.getByText(/^\d+ of \d+ shown\.$/);
  await expect(line).toBeVisible();
  const [shown, total] = (await line.textContent())!.match(/\d+/g)!.map(Number);
  test.skip(total! <= shown!, "Every account fits on one page here.");
  await expect(page.getByRole("button", { name: /next|more/i }).or(page.getByRole("link", { name: /next|more/i }))).toBeVisible({
    timeout: 5_000,
  });
});

test("P8-F-6: a refused load keeps the order number in the form", async ({ adminPage: page }) => {
  test.skip(true, DELIVERY_SUSPENDED);
  const cancelled = await api<{ results: { order_number: string }[] }>(page, "/staff/orders/?status=CANCELLED");
  test.skip(cancelled.results.length === 0, "No cancelled order on this stack.");
  await page.goto(`${ADMIN}/delivery`);
  await page.getByRole("button", { name: "Load an order" }).first().click();
  const field = page.getByLabel("Order number");
  await field.fill(cancelled.results[0]!.order_number);
  await page.getByRole("button", { name: "Load order" }).click();
  await expect(page.getByText(/is not ready to go out/)).toBeVisible();
  await expect(field).toHaveValue(cancelled.results[0]!.order_number, { timeout: 5_000 });
});

test("P8-F-6: a refused tier is reported where the form is", async ({ adminPage: page }) => {
  await page.goto(`${ADMIN}/distribution`);
  await page.getByLabel(/^Code/).first().fill(`AUDIT_${stamp}`);
  await page.getByLabel(/^Name/).first().fill("Audit bad band");
  await page.getByLabel(/^Fewest states/).fill("5");
  await page.getByLabel("Most states (empty for no limit)").fill("2");
  await page.getByRole("button", { name: "Add tier" }).click();
  await expect(page.getByText("The maximum cannot be below the minimum.", { exact: false })).toBeInViewport({ timeout: 5_000 });
});

test("P8-F-7: a count below what orders hold is explained, not a negative number", async ({ adminPage: page }) => {
  await page.goto(`${ADMIN}/inventory`);
  const row = page.getByRole("row", { name: /Bananas/ });
  await row.getByRole("button", { name: "Adjust" }).click();
  await page.getByLabel(/Counted how many/).fill("0");
  await page.getByRole("button", { name: "Adjust stock" }).click();
  const message = page.getByRole("alert").filter({ hasText: /Bananas/ });
  await expect(message).toBeVisible();
  await expect(message).toContainText("held for orders");
  await expect(message).not.toContainText(/-\d/, { timeout: 5_000 });
  await page.getByRole("button", { name: "Cancel" }).click();
});

test("P8-F-11 (fixed): each category's Hide button names its category", async ({ adminPage: page }) => {
  await page.goto(`${ADMIN}/categories`);
  await expect(page.getByRole("button", { name: "Edit Vegetables" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Hide Vegetables" })).toBeVisible({ timeout: 5_000 });
});

test("P8-F-12 (fixed): the orders header keeps today's figure while searching", async ({ adminPage: page }) => {
  await page.goto(`${ADMIN}/orders`);
  const header = page.getByText(/orders? today\./).first();
  await expect(header).toContainText(/\d+ to pack/);
  const before = (await header.textContent())!.match(/(\d+) to pack/)![1];
  const first = (await page.getByRole("link", { name: /^KF-/ }).first().textContent())!.trim();
  await page.getByPlaceholder("Order number, name or email").fill(first);
  await expect(page.getByRole("link", { name: /^KF-/ })).toHaveCount(1);
  await expect(header).toContainText(`${before} to pack`, { timeout: 5_000 });
});
