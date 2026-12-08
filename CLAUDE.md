@AGENTS.md

# Kuyash frontend

Next.js app wired to the Django API (`dohoudaniel/kuyashfarm-backend`). Its visual design started from `ejirocastro/kuyashfarm` (DESIGN), merged in Phase 0, and since Phase 7 (8 December 2026) follows the design system spec, `product-docs/09_DESIGN_SYSTEM_SPEC.md`; the roadmap and specs live in `../../product-docs/` when this repo sits in the Kuyash workspace.

## Standing rule

**The visual layer follows the design system; the data layer follows the API contract.**

- Markup, Tailwind classes, tokens, copy and images: `product-docs/09_DESIGN_SYSTEM_SPEC.md` wins (owner decision, 8 December 2026). Use its tokens in `app/globals.css` (`text-caption` … `text-display`, colour roles such as `text-label` and `border-control`, `eyebrow`) and the components in `components/ui/`; `/design-system` shows them all. Nothing under 12 px, no `font-mono` (`font-code` for codes and references), no raw hex in components. `tests/design-tokens.test.ts` and the source guards enforce this.
- DESIGN (`upstream`, `ejirocastro/kuyashfarm`) is no longer the visual source. Merge its changes only when the owner asks; never edit DESIGN's repository from here.
- Anything that talks to the backend (auth, cart, checkout, orders, admin, academy registration): this repo wins, and it follows `product-docs/03_API_CONTRACT.md` and the generated types in `lib/api/schema.d.ts`.
- Never copy DESIGN's data layer: no localStorage cart or orders, no card-number form, no mock admin (`lib/features/*`), no `SUPER_ADMIN`, no `/academy/classes/[id]` (classes are addressed by slug), no hardcoded product list or prices, no Unsplash hotlinks (photos are self-hosted in `public/images/stock/`, recorded in `MANIFEST.json`). `tests/no-fake-flows.test.ts` fails if any of these comes back.
- A form with no backend endpoint is disabled with a TODO naming the task that adds the endpoint. It never fakes success.
- Never display data the API does not provide (ratings, reviews, invented statistics or badges).
- Header and footer are mounted once by `SiteChrome` in the root layout. A page must not render its own `<Navbar />` or `<Footer />`.

## Commands

```bash
npx tsc --noEmit && npx eslint .
NODE_OPTIONS=--no-experimental-webstorage npm test     # flag needed on Node >= 25, see below
npx vitest run tests/cart-sign-in.test.tsx            # one file
NEXT_PUBLIC_API_URL=https://api.example.invalid/api/v1 npm run build
node scripts/check-bundle-secrets.mjs
npm run api:sync      # copy ../kuyashfarm-backend/openapi.yaml and regenerate lib/api/schema.d.ts
npm run api:check     # fail if schema.d.ts is stale (also enforced by tests/api-schema.test.ts)
```

End-to-end tests need the API running on `127.0.0.1:8000` with the e2e seed data (backend: `ensure_schema`, `migrate`, `seed_catalogue`, `seed_academy`, `seed_e2e`, then `runserver`; see `.github/workflows/ci.yml`, job "End-to-end"). Run the API with `EMAIL_BACKEND=django.core.mail.backends.filebased.EmailBackend EMAIL_FILE_PATH=<dir>`: an unverified account cannot sign in, so specs read verification links from `<dir>` (`e2e/verify-email.ts`).

```bash
NODE_OPTIONS=--no-experimental-webstorage NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api/v1 \
  E2E_API_URL=http://127.0.0.1:8000/api/v1 E2E_MAIL_DIR=<dir> npx playwright test [e2e/checkout.spec.ts]
```

The staging smoke test drives the deployed staging site instead and starts nothing (`playwright.staging.config.ts`, `e2e/staging/`; the default suite ignores that folder). It refuses production hosts and places a real unpaid order per run. `STAGING_URL` and `STAGING_API_URL` default to staging; the customer account is one created and verified by hand, never a `seed_e2e` account.

```bash
STAGING_CUSTOMER_EMAIL=… STAGING_CUSTOMER_PASSWORD=… npm run test:e2e:staging
```

Deployment (Vercel; production `kuyashfarm.com`, staging `staging.kuyashfarm.com` as a separate project) is in `DEPLOYMENT-GUIDE.md`.

CI (`.github/workflows/ci.yml`) runs on pull requests and on pushes to `main`, `staging` and `dohoudaniel`. It is blocked by GitHub billing at the moment, so run the commands above yourself before calling work done.

## Things that bite

- **Node >= 25 ships a global `localStorage`** that shadows jsdom's and is undefined without `--localstorage-file`; every unit test then fails in `tests/setup.ts`. CI uses Node 22. Locally, pass `NODE_OPTIONS=--no-experimental-webstorage`.
- **The build refuses to run without `NEXT_PUBLIC_API_URL`** (`lib/api/client.ts`): it is inlined at build time.
- **Only a build with `NEXT_PUBLIC_SITE_URL` exactly `https://kuyashfarm.com` (or `www.`) is indexable** (`lib/site.ts` `isIndexable`). Every other build, including production with the variable missing, serves a disallow-all `robots.txt`, `X-Robots-Tag: noindex` on every response and noindex metadata. `tests/staging-noindex.test.ts` pins it; tests that describe production must set the variable.
- **`NEXT_PRERENDER_OFFLINE` is read by nothing now.** `fetchPublic()` falls back on any failure when the caller passes `offlineFallback`, so a build with the API down succeeds and ships empty lists. CI and `playwright.config.ts` still set the flag; it is harmless there and never belongs in a real deploy.
- **Cart state has had three races** (OI-1, OI-3 in the git log). The guest basket must be merged *before* `isAuthenticated` flips, on sign-in and on session restore, and a landed cart mutation supersedes any `load()` in flight. `tests/cart-sign-in.test.tsx` pins all of it.
- **`app/template.tsx` is deliberately absent.** On Next 16.5 a template wrapper intermittently mounted the incoming page twice; the page fade is a CSS animation on `<main>` in `globals.css`.
- **`AGENTS.md` is written by `next dev`** and is committed as it writes it. Do not edit it by hand; if `next dev` changes it, commit the change with your work.
- **`eslint-plugin-react-hooks` is pinned to 7.0.1** via `overrides` in `package.json`; 7.1.1's stricter rules flag 37 existing call sites. Fix those before unpinning.
- **The browser suite runs in Chromium and WebKit** (`--project chromium` or `--project webkit` for one). WebKit runs page scripts later than Chromium: type into a form only after `hydrated()` (`e2e/hydrated.ts`), or the first field is wiped when React takes over, and do not read the first `role="alert"` blindly, because Next's route announcer is one too.
- **WebKit locally on Ubuntu** may need libraries Playwright's `install-deps` does not cover (libevent, libavif, libmanette, libgav1, libhidapi-hidraw, libbacktrace). Its launcher overwrites `LD_LIBRARY_PATH`, so they go in `~/.cache/ms-playwright/webkit-*/minibrowser-wpe/sys/lib/`. From a VS Code snap terminal, unset `GIO_MODULE_DIR GTK_PATH GTK_EXE_PREFIX LOCPATH GDK_PIXBUF_MODULE_FILE GDK_PIXBUF_MODULEDIR GSETTINGS_SCHEMA_DIR GTK_IM_MODULE_FILE` (`env -u …`), or every navigation fails with "WebKit encountered an internal error". CI needs neither.
- Repeated local e2e runs place real orders and use up seeded stock; top up through the backend's `catalog.services.restock`, not by editing rows.
