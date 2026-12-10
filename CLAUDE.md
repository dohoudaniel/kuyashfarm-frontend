@AGENTS.md

# Kuyash frontend

Next.js app wired to the Django API (`dohoudaniel/kuyashfarm-backend`). Its visual design started from `ejirocastro/kuyashfarm` (DESIGN), merged in Phase 0, and since Phase 7 (8 December 2026) follows the design system spec, `product-docs/09_DESIGN_SYSTEM_SPEC.md`; the roadmap and specs live in `../../product-docs/` when this repo sits in the Kuyash workspace.

## Layout (SA-1, spec 23)

An npm-workspaces repository. Run every command below from the repository root unless it says otherwise.

```
apps/site/          @kuyash/site   the public site and today's back office (Next.js). `@/` imports resolve here.
apps/admin/         @kuyash/admin  admin.kuyashfarm.com: every back-office screen, administrators only (SA-2, port 3001)
apps/staff/         @kuyash/staff  staff.kuyashfarm.com: the screens staff may use (port 3002)
apps/driver/        @kuyash/driver driver.kuyashfarm.com: a driver's round (port 3003)
packages/config/    @kuyash/config the Next config every app shares: security headers, CSP, public variables, images
packages/theme/     @kuyash/theme  globals.css (tokens, Tailwind theme) and tokens.ts
packages/ui/        @kuyash/ui     the shared components (was components/ui) and `cx` (utils.ts)
packages/api/       @kuyash/api    the API layer (was lib/api), openapi.yaml, generated schema.d.ts, api:sync/api:check
packages/auth/      @kuyash/auth   AuthContext, safe-redirect and TwoFactorSection
packages/site-kit/  @kuyash/site-kit  parts of the public site the back office also renders (SA-2): service and project
                                      templates for previews, site photos, contact details, NotificationBell,
                                      the cart store, validation, delivery zones
packages/backoffice/ @kuyash/backoffice  the back-office screens, shell, guard, nav and parts (was app/admin and
                                      components/admin) and the driver's round; the site's /admin and /driver
                                      pages mount them until SA-6
```

Back-office screens are named by screen path (`/orders`, `/` for the overview), never by address: links go through
`useBackofficeRouting()` (`packages/backoffice/routing.tsx`), which puts them under `/admin` on the site and at the root
of an app, sends public pages to the site's host, and skips screens the app does not mount.

Import shared code by package name (`@kuyash/ui/Button`, `@kuyash/api/orders`), never by a relative path into another package. Packages ship TypeScript source; `apps/site/next.config.ts` lists them in `transpilePackages`. The site keeps what only it uses (most of `lib/data`, `lib/api/blog.ts`, the wishlist store). A package never imports from an app. `.env.local` belongs in `apps/site/`.

## Standing rule

**The visual layer follows the design system; the data layer follows the API contract.**

- Markup, Tailwind classes, tokens, copy and images: `product-docs/09_DESIGN_SYSTEM_SPEC.md` wins (owner decision, 8 December 2026). Use its tokens in `packages/theme/globals.css` (`text-caption` … `text-display`, colour roles such as `text-label` and `border-control`, `eyebrow`) and the components in `packages/ui/` (`@kuyash/ui`); `/design-system` shows them all. Nothing under 12 px, no `font-mono` (`font-code` for codes and references), no raw hex in components. `apps/site/tests/design-tokens.test.ts` and the source guards enforce this.
- DESIGN (`upstream`, `ejirocastro/kuyashfarm`) is no longer the visual source. Merge its changes only when the owner asks; never edit DESIGN's repository from here.
- Anything that talks to the backend (auth, cart, checkout, orders, admin, academy registration): this repo wins, and it follows `product-docs/03_API_CONTRACT.md` and the generated types in `packages/api/schema.d.ts`.
- Never copy DESIGN's data layer: no localStorage cart or orders, no card-number form, no mock admin (`lib/features/*`), no `SUPER_ADMIN`, no `/academy/classes/[id]` (classes are addressed by slug), no hardcoded product list or prices, no Unsplash hotlinks (photos are self-hosted in `apps/site/public/images/stock/`, recorded in `MANIFEST.json`). `apps/site/tests/no-fake-flows.test.ts` fails if any of these comes back.
- A form with no backend endpoint is disabled with a TODO naming the task that adds the endpoint. It never fakes success.
- Never display data the API does not provide (ratings, reviews, invented statistics or badges).
- Header and footer are mounted once by `SiteChrome` in the root layout. A page must not render its own `<Navbar />` or `<Footer />`.

## Commands

```bash
npx tsc --noEmit && npx eslint .
NODE_OPTIONS=--no-experimental-webstorage npm test     # flag needed on Node >= 25, see below
npx vitest run apps/site/tests/cart-sign-in.test.tsx   # one file
API_URL=https://api.example.invalid/api/v1 npm run build
API_URL=https://api.example.invalid/api/v1 SITE_URL=https://kuyashfarm.example.invalid npm run build:apps   # admin, staff, driver
npm run check:bundle  # after a build: no secrets in the client bundle (check:bundle:apps for the three apps)
npm run api:sync      # copy ../kuyashfarm-backend/openapi.yaml and regenerate packages/api/schema.d.ts
npm run api:check     # fail if schema.d.ts is stale (also enforced by apps/site/tests/api-schema.test.ts)
```

End-to-end tests need the API running on `127.0.0.1:8000` with the e2e seed data (backend: `ensure_schema`, `migrate`, `seed_catalogue`, `seed_academy`, `seed_e2e`, then `runserver`; see `.github/workflows/ci.yml`, job "End-to-end"). Run the API with `EMAIL_BACKEND=django.core.mail.backends.filebased.EmailBackend EMAIL_FILE_PATH=<dir>`: an unverified account cannot sign in, so specs read verification links from `<dir>` (`apps/site/e2e/verify-email.ts`). Playwright runs from `apps/site` (`cd apps/site`, or `npm run test:e2e` from the root).

```bash
NODE_OPTIONS=--no-experimental-webstorage API_URL=http://127.0.0.1:8000/api/v1 \
  E2E_API_URL=http://127.0.0.1:8000/api/v1 E2E_MAIL_DIR=<dir> npx playwright test [e2e/checkout.spec.ts]
```

The staging smoke test drives the deployed staging site instead and starts nothing (`apps/site/playwright.staging.config.ts`, `apps/site/e2e/staging/`; the default suite ignores that folder). It refuses production hosts and places a real unpaid order per run. `STAGING_URL` and `STAGING_API_URL` default to staging; the customer account is one created and verified by hand, never a `seed_e2e` account.

```bash
STAGING_CUSTOMER_EMAIL=… STAGING_CUSTOMER_PASSWORD=… npm run test:e2e:staging
```

Deployment (Vercel; production `kuyashfarm.com`, staging `staging.kuyashfarm.com` as a separate project) is in `DEPLOYMENT-GUIDE.md`.

CI (`.github/workflows/ci.yml`) runs on pull requests and on pushes to `main`, `staging` and `dohoudaniel`. It is blocked by GitHub billing at the moment, so run the commands above yourself before calling work done.

## Things that bite

- **Node >= 25 ships a global `localStorage`** that shadows jsdom's and is undefined without `--localstorage-file`; every unit test then fails in `apps/site/tests/setup.ts`. CI uses Node 22. Locally, pass `NODE_OPTIONS=--no-experimental-webstorage`.
- **A new package with markup must be added to `@source` in `packages/theme/globals.css`.** Tailwind scans only the app's folder and those sources; a missing package builds green and loses its styles (SA-2 lost 12 KB of CSS this way). `apps/site/tests/tailwind-sources.test.ts` checks the list.
- **The build refuses to run without `API_URL`** (`packages/api/client.ts`): it is inlined at build time.
- **Only a build with `SITE_URL` exactly `https://kuyashfarm.com` (or `www.`) is indexable** (`apps/site/lib/site.ts` `isIndexable`). Every other build, including production with the variable missing, serves a disallow-all `robots.txt`, `X-Robots-Tag: noindex` on every response and noindex metadata. `apps/site/tests/staging-noindex.test.ts` pins it; tests that describe production must set the variable.
- **`NEXT_PRERENDER_OFFLINE` is read by nothing now.** `fetchPublic()` falls back on any failure when the caller passes `offlineFallback`, so a build with the API down succeeds and ships empty lists. CI and `playwright.config.ts` still set the flag; it is harmless there and never belongs in a real deploy.
- **Cart state has had three races** (OI-1, OI-3 in the git log). The guest basket must be merged *before* `isAuthenticated` flips, on sign-in and on session restore, and a landed cart mutation supersedes any `load()` in flight. `apps/site/tests/cart-sign-in.test.tsx` pins all of it.
- **`apps/site/app/template.tsx` is deliberately absent.** On Next 16.5 a template wrapper intermittently mounted the incoming page twice; the page fade is a CSS animation on `<main>` in `globals.css`.
- **`AGENTS.md` is written by `next dev`** and is committed as it writes it. Do not edit it by hand; if `next dev` changes it, commit the change with your work.
- **`eslint-plugin-react-hooks` is pinned to 7.0.1** via `overrides` in the root `package.json`; 7.1.1's stricter rules flag 37 existing call sites. Fix those before unpinning.
- **The browser suite runs in Chromium and WebKit** (`--project chromium` or `--project webkit` for one). WebKit runs page scripts later than Chromium: type into a form only after `hydrated()` (`apps/site/e2e/hydrated.ts`), or the first field is wiped when React takes over, and do not read the first `role="alert"` blindly, because Next's route announcer is one too.
- **WebKit locally on Ubuntu** may need libraries Playwright's `install-deps` does not cover (libevent, libavif, libmanette, libgav1, libhidapi-hidraw, libbacktrace). Its launcher overwrites `LD_LIBRARY_PATH`, so they go in `~/.cache/ms-playwright/webkit-*/minibrowser-wpe/sys/lib/`. From a VS Code snap terminal, unset `GIO_MODULE_DIR GTK_PATH GTK_EXE_PREFIX LOCPATH GDK_PIXBUF_MODULE_FILE GDK_PIXBUF_MODULEDIR GSETTINGS_SCHEMA_DIR GTK_IM_MODULE_FILE` (`env -u …`), or every navigation fails with "WebKit encountered an internal error". CI needs neither.
- Repeated local e2e runs place real orders and use up seeded stock; top up through the backend's `catalog.services.restock`, not by editing rows.
