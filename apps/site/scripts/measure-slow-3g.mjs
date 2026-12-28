#!/usr/bin/env node
/**
 * How long the home page takes on a slow phone connection (launch checklist
 * F: "Site usable on a slow 3G profile: home page interactive in a time you
 * have written down and accepted").
 *
 *   node scripts/measure-slow-3g.mjs [url] [runs]
 *   node scripts/measure-slow-3g.mjs https://staging.example.com/ 5
 *
 * Profile: Chrome DevTools' classic "Slow 3G" (2,000 ms round trip,
 * 500 kbit/s × 0.8 each way, so about 50 KB/s), a 4× CPU slowdown, and a
 * phone screen (390 × 844). Every run starts with an empty cache, as a first
 * visit does.
 *
 * "Interactive" is when the page first answers a tap: the menu button is
 * tapped every 250 ms from the start, and the time is taken when it opens
 * the menu. Before React has hydrated, a tap does nothing, so this is the
 * moment the page actually works, not when it was painted.
 *
 * Prints the median of each measure and every run as JSON. Against a local
 * server the network profile is all the delay there is; on staging the
 * server's own time is added.
 */

import { chromium } from "@playwright/test";

const url = process.argv[2] ?? "http://127.0.0.1:3100/";
const runs = Number(process.argv[3] ?? 3);

const SLOW_3G = {
  offline: false,
  latency: 2000,
  downloadThroughput: ((500 * 1000) / 8) * 0.8,
  uploadThroughput: ((500 * 1000) / 8) * 0.8,
};
const CPU_SLOWDOWN = 4;
const GIVE_UP_MS = 120_000;

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

async function once(browser) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.__paint = { fcp: null, lcp: null };
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.name === "first-contentful-paint") window.__paint.fcp = entry.startTime;
      }
    }).observe({ type: "paint", buffered: true });
    new PerformanceObserver((list) => {
      const entries = list.getEntries();
      window.__paint.lcp = entries[entries.length - 1].startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });

  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", SLOW_3G);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN });
  let bytes = 0;
  const urls = new Map();
  const sizes = new Map();
  cdp.on("Network.responseReceived", (event) => urls.set(event.requestId, event.response.url));
  cdp.on("Network.loadingFinished", (event) => {
    bytes += event.encodedDataLength;
    const where = urls.get(event.requestId) ?? event.requestId;
    sizes.set(where, (sizes.get(where) ?? 0) + event.encodedDataLength);
  });

  const started = Date.now();
  const navigation = page.goto(url, { waitUntil: "load", timeout: GIVE_UP_MS });

  // Tap the menu until it opens.
  const menu = page.getByRole("button", { name: "Menu", exact: true });
  let interactive = null;
  while (Date.now() - started < GIVE_UP_MS) {
    try {
      if (await menu.isVisible()) {
        await menu.tap({ timeout: 1000, noWaitAfter: true });
        if ((await menu.getAttribute("aria-expanded")) === "true") {
          interactive = Date.now() - started;
          break;
        }
      }
    } catch {
      // Not on the page yet, or detached by a re-render: try again.
    }
    await page.waitForTimeout(250);
  }
  await navigation;
  const loaded = Date.now() - started;
  // Largest paint is final once the person has interacted; read it now.
  const paint = await page.evaluate(() => window.__paint);
  // Not time to first byte: Chrome applies the emulated latency outside the
  // page's own navigation timing, which would report it as near zero.
  const domContentLoaded = await page.evaluate(
    () => performance.getEntriesByType("navigation")[0].domContentLoadedEventEnd,
  );
  await context.close();

  return {
    first_paint_ms: paint.fcp === null ? null : Math.round(paint.fcp),
    largest_paint_ms: paint.lcp === null ? null : Math.round(paint.lcp),
    dom_content_loaded_ms: Math.round(domContentLoaded),
    interactive_ms: interactive,
    load_event_ms: loaded,
    transferred_kb: Math.round(bytes / 1024),
    largest_kb: [...sizes]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([where, size]) => `${Math.round(size / 1024)} ${where.replace(/^https?:\/\/[^/]+/, "")}`),
  };
}

const browser = await chromium.launch();
const results = [];
for (let i = 0; i < runs; i++) {
  const result = await once(browser);
  results.push(result);
  console.error(`run ${i + 1}/${runs}:`, JSON.stringify(result));
}
await browser.close();

const keys = Object.keys(results[0]).filter((key) => key !== "largest_kb");
const summary = Object.fromEntries(
  keys.map((key) => {
    const values = results.map((r) => r[key]).filter((v) => v !== null);
    return [key, values.length === results.length ? median(values) : null];
  }),
);
console.log(
  JSON.stringify(
    {
      url,
      profile: { ...SLOW_3G, cpuSlowdown: CPU_SLOWDOWN, viewport: "390x844" },
      runs,
      median: summary,
      largest_downloads_first_run_kb: results[0].largest_kb,
      results: results.map((r) => Object.fromEntries(Object.entries(r).filter(([key]) => key !== "largest_kb"))),
    },
    null,
    2,
  ),
);
if (summary.interactive_ms === null) {
  console.error("The page never answered a tap within the time allowed.");
  process.exit(1);
}
