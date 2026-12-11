import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";

import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The driver app's service worker (spec 23, SA-8e), run in a sandbox with a
 * stand-in Cache Storage and network. It keeps the app, so the app opens
 * without signal, and it never touches the API or what the page keeps.
 */

const ORIGIN = "https://driver.example.invalid";
const SOURCE = readFileSync(join(__dirname, "..", "..", "driver", "public", "sw.js"), "utf8");
const PAGE_HTML = `<html><script src="/_next/static/chunks/app.js"></script><link href="/_next/static/css/app.css"></html>`;

type Handler = (event: unknown) => void;

function sandbox() {
  const stores = new Map<string, Map<string, Response>>();
  const keyOf = (request: string | Request) => new URL(typeof request === "string" ? request : request.url, ORIGIN).href;
  const open = async (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      put: async (request: string | Request, response: Response) => void store.set(keyOf(request), response),
      match: async (request: string | Request) => store.get(keyOf(request))?.clone(),
      add: async (request: string) => {
        const response = await network(new Request(keyOf(request)));
        if (!response.ok) throw new Error("not ok");
        store.set(keyOf(request), response);
      },
    };
  };
  let offline = false;
  const network = vi.fn(async (input: string | Request) => {
    if (offline) throw new TypeError("Failed to fetch");
    const url = keyOf(input);
    if (url === `${ORIGIN}/`) return new Response(PAGE_HTML, { status: 200 });
    return new Response(`body of ${url}`, { status: 200 });
  });
  const handlers: Record<string, Handler> = {};
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, handler: Handler) => void (handlers[type] = handler),
    skipWaiting: vi.fn(async () => {}),
    clients: { claim: vi.fn(async () => {}) },
  };
  const caches = {
    open,
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  };
  runInNewContext(SOURCE, { self, caches, fetch: network, URL, Response, Request, Promise, Set });

  const lifecycle = async (type: "install" | "activate") => {
    let done: Promise<unknown> = Promise.resolve();
    handlers[type]({ waitUntil: (promise: Promise<unknown>) => void (done = promise) });
    await done;
  };
  const request = async (url: string, init: { mode?: string; method?: string; headers?: Record<string, string> } = {}) => {
    let answer: Promise<Response> | undefined;
    const req = Object.assign(new Request(new URL(url, ORIGIN).href, { method: init.method ?? "GET", headers: init.headers }), {});
    Object.defineProperty(req, "mode", { value: init.mode ?? "cors" });
    handlers.fetch({
      request: req,
      respondWith: (promise: Promise<Response>) => void (answer = promise),
      waitUntil: () => {},
    });
    return answer;
  };
  return {
    stores,
    network,
    self,
    lifecycle,
    request,
    goOffline: () => void (offline = true),
  };
}

let sw: ReturnType<typeof sandbox>;
beforeEach(() => {
  sw = sandbox();
});

describe("installing", () => {
  it("saves the page and the scripts and styles it names", async () => {
    await sw.lifecycle("install");
    const [store] = [...sw.stores.values()];
    expect([...store.keys()].sort()).toEqual([
      `${ORIGIN}/`,
      `${ORIGIN}/_next/static/chunks/app.js`,
      `${ORIGIN}/_next/static/css/app.css`,
    ]);
    expect(sw.self.skipWaiting).toHaveBeenCalled();
  });

  it("drops what an older version saved", async () => {
    sw.stores.set("kuyash-driver-v0", new Map());
    await sw.lifecycle("install");
    await sw.lifecycle("activate");
    expect([...sw.stores.keys()]).toHaveLength(1);
    expect(sw.stores.has("kuyash-driver-v0")).toBe(false);
    expect(sw.self.clients.claim).toHaveBeenCalled();
  });
});

describe("without signal", () => {
  beforeEach(async () => {
    await sw.lifecycle("install");
    sw.goOffline();
  });

  it("opens the saved page", async () => {
    const response = await sw.request("/", { mode: "navigate" });
    expect(await response!.text()).toBe(PAGE_HTML);
  });

  it("serves the saved scripts", async () => {
    const response = await sw.request("/_next/static/chunks/app.js");
    expect(await response!.text()).toContain("app.js");
  });
});

describe("with signal", () => {
  it("fetches the page first, so a new release shows at once", async () => {
    await sw.lifecycle("install");
    sw.network.mockClear();
    await sw.request("/", { mode: "navigate" });
    expect(sw.network).toHaveBeenCalledTimes(1);
  });
});

describe("what it leaves alone", () => {
  it("never answers for the API or another host", async () => {
    expect(await sw.request("https://api.example.invalid/api/v1/delivery/my-runs/")).toBeUndefined();
  });

  it("never answers for a tap being sent", async () => {
    expect(await sw.request("/anything", { method: "POST" })).toBeUndefined();
  });

  it("never answers for React Server Component payloads", async () => {
    expect(await sw.request("/?_rsc=abc")).toBeUndefined();
    expect(await sw.request("/", { headers: { RSC: "1" } })).toBeUndefined();
  });
});

describe("the app", () => {
  it("registers the worker and serves it fresh", async () => {
    const source = readFileSync(join(__dirname, "..", "..", "..", "packages", "backoffice", "driver", "DriverApp.tsx"), "utf8");
    expect(source).toMatch(/serviceWorker\.register\("\/sw\.js"/);
    process.env.API_URL ??= "https://api.example.invalid/api/v1";
    process.env.SITE_URL ??= "https://kuyashfarm.example.invalid";
    const app = "driver";
    const config = (await import(`../../${app}/next.config.ts`)).default;
    const rules: { source: string; headers: { key: string; value: string }[] }[] = await config.headers!();
    const rule = rules.find((entry) => entry.source === "/sw.js")!;
    expect(rule.headers).toContainEqual({ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" });
  });
});
