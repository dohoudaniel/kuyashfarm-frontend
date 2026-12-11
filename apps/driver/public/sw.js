/**
 * The driver app's service worker (spec 23, SA-8e): the app opens with no
 * signal.
 *
 * It keeps the app itself (the page and its scripts and styles), never the
 * data. Today's run and the taps waiting to be sent are kept by the page in
 * localStorage (packages/backoffice/driver/offline.ts), and requests to the
 * API, which is another origin, never pass through here.
 *
 *  - the page: network first, so a new release is picked up at once, and the
 *    saved copy when there is no signal;
 *  - /_next/static: cache first; those file names change with every build;
 *  - anything else of ours (icons, fonts): the saved copy, refreshed behind it;
 *    React Server Component requests are left alone.
 *
 * Bump VERSION to drop every saved copy at the next visit.
 */

const VERSION = "kuyash-driver-v1";
const PAGE = "/";
const STATIC = "/_next/static/";

/** The build's files the page names, so they are saved before the first offline open. */
function assetsIn(html) {
  const found = new Set();
  for (const match of html.matchAll(/\/_next\/static\/[^"'\s)\\]+/g)) found.add(match[0]);
  return [...found];
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      const response = await fetch(PAGE, { cache: "no-store" });
      if (response.ok) {
        await cache.put(PAGE, response.clone());
        const assets = assetsIn(await response.text());
        // One missing file must not stop the rest from being saved.
        await Promise.allSettled(assets.map((url) => cache.add(url)));
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name !== VERSION) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

async function pageFirstFromNetwork(request) {
  const cache = await caches.open(VERSION);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(PAGE, response.clone());
    return response;
  } catch (error) {
    const saved = await cache.match(PAGE);
    if (saved) return saved;
    throw error;
  }
}

async function savedFirst(request) {
  const cache = await caches.open(VERSION);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

async function savedThenRefreshed(request, event) {
  const cache = await caches.open(VERSION);
  const saved = await cache.match(request);
  const fresh = fetch(request).then(async (response) => {
    if (response.ok) await cache.put(request, response.clone());
    return response;
  });
  if (saved) {
    event.waitUntil(fresh.catch(() => undefined));
    return saved;
  }
  return fresh;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // The API and every other host: not ours to keep.
  if (url.origin !== self.location.origin) return;
  // React Server Component payloads belong to one build and one moment.
  if (url.searchParams.has("_rsc") || request.headers.get("RSC")) return;

  if (request.mode === "navigate") event.respondWith(pageFirstFromNetwork(request));
  else if (url.pathname.startsWith(STATIC)) event.respondWith(savedFirst(request));
  else event.respondWith(savedThenRefreshed(request, event));
});
