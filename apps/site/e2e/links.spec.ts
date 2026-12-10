import { expect, test, type APIRequestContext } from "@playwright/test";

/**
 * No dead links (launch checklist B: "No 404 from any navigation, footer or
 * home-page link"; "Every link in every email resolves").
 *
 * The site: every same-site link on the home page (header, footer and body),
 * and every same-site link on the pages those lead to, answers without a
 * 4xx or 5xx. Two steps from the home page covers every page a visitor can
 * reach from the navigation; deeper pages (one product, one class) come
 * from data, and their routes are covered by the shop and academy specs.
 *
 * The emails: every path the API puts in an email or a payment callback is a
 * real page here. The list mirrors the backend (paths found with
 * `grep -rn "frontend_url\|frontend_base" --include=*.py`); tokens and
 * references are placeholders, so each page must render its own "invalid or
 * expired" state rather than the 404 page.
 */

const MAX_DEPTH = 2;

function sameSitePaths(html: string): string[] {
  const paths = new Set<string>();
  for (const [, href] of html.matchAll(/href="([^"]*)"/g)) {
    // Same-site page links only: no assets, mail, phone or other sites.
    if (!href.startsWith("/") || href.startsWith("//")) continue;
    if (href.startsWith("/_next/") || /\.(png|jpe?g|webp|svg|ico|css|js|xml|txt|webmanifest)(\?|$)/.test(href)) {
      continue;
    }
    const path = href.replace(/&amp;/g, "&").split("#")[0] || "/";
    paths.add(path);
  }
  return [...paths];
}

async function crawl(request: APIRequestContext) {
  const seen = new Map<string, { status: number; from: string }>();
  let frontier: { path: string; from: string }[] = [{ path: "/", from: "(start)" }];

  for (let depth = 0; depth <= MAX_DEPTH && frontier.length; depth++) {
    const next: typeof frontier = [];
    for (const { path, from } of frontier) {
      if (seen.has(path)) continue;
      const response = await request.get(path, { maxRedirects: 5 });
      seen.set(path, { status: response.status(), from });
      const type = response.headers()["content-type"] ?? "";
      if (depth < MAX_DEPTH && response.ok() && type.includes("text/html")) {
        for (const link of sameSitePaths(await response.text())) {
          if (!seen.has(link)) next.push({ path: link, from: path });
        }
      }
    }
    frontier = next;
  }
  return seen;
}

test.describe("links", () => {
  test.describe.configure({ timeout: 180_000 });

  test("every page within two clicks of the home page exists", async ({ request }) => {
    const seen = await crawl(request);
    const broken = [...seen].filter(([, r]) => r.status >= 400).map(([p, r]) => `${p} (${r.status}, linked from ${r.from})`);

    // A crawl that found almost nothing would pass vacuously.
    expect(seen.size, "pages reached").toBeGreaterThan(30);
    expect(broken, "broken links").toEqual([]);
  });

  const EMAILED = [
    "/", // every email's header (core/mailer.py site_url)
    "/verify-email?uid=MQ&token=placeholder", // accounts/tasks.py
    "/reset-password?uid=MQ&token=placeholder", // accounts/tasks.py
    "/forgot-password", // duplicate registration, security notices
    "/login", // duplicate registration
    "/categories", // welcome email
    "/accept-invitation?token=placeholder", // staff invitation
    "/newsletter/confirm?token=placeholder", // core/tasks.py
    "/newsletter/unsubscribe?token=placeholder", // core/tasks.py
    "/orders/KUY-00000000-0000", // orders/tasks.py order emails
    "/academy/registrations/placeholder", // academy/tasks.py
    "/academy/registrations/placeholder?paid=1", // academy/payments.py callback
    "/checkout/confirm?reference=placeholder", // orders/payments.py callback
  ];

  for (const path of EMAILED) {
    test(`the emailed link ${path} lands on a real page`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status(), path).toBeLessThan(400);
      await expect(page.getByText(/page not found|couldn.t find (this|that) page/i)).toHaveCount(0);
    });
  }
});
