import type { Page } from "@playwright/test";

/**
 * Paystack's part, imitated: there is no Paystack key where these run.
 *
 * The order is the real API's. Only the start of its payment is answered
 * here, with an address that leads back to the order's own page unpaid, as
 * when a customer leaves Paystack without paying.
 */
export async function paystackLeadsBack(page: Page) {
  await page.route("**/payments/paystack/*/initialize/**", async (route) => {
    const number = route.request().url().match(/paystack\/([^/]+)\/initialize/)![1]!;
    const origin = new URL(page.url()).origin;
    await route.fulfill({
      status: 200,
      headers: { "access-control-allow-origin": origin, "access-control-allow-credentials": "true" },
      json: {
        success: true,
        message: "",
        data: { authorization_url: `${origin}/orders/${number}`, reference: `${number}-01` },
      },
    });
  });
}
