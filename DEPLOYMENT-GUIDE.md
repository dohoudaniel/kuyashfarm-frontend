# Deploying the Kuyash Integrated Farm storefront to Vercel

How this repository becomes the live site at `https://kuyashfarm.com`, and the
staging copy at `https://staging.kuyashfarm.com`, both on Vercel.

Written against the code in this repository as of 2026-12-07. Where a claim
comes from a file, the file is named so you can check it.

> **Deploy the API first.** The build fetches from it, and a site built while
> the API is down ships with an empty shop (§12). The backend guide is
> `../kuyashfarm-backend/DEPLOYMENT-GUIDE.md`. For staging, the owner's
> step-by-step click path, with exact values, is the workspace's
> `product-docs/06_STAGING_RUNBOOK.md` (outside this repository).

---

## Contents

1. [The two environments](#1-the-two-environments)
2. [Before you start](#2-before-you-start)
3. [Create the Vercel project](#3-create-the-vercel-project)
4. [Environment variables](#4-environment-variables)
5. [Why these must be *build-time* variables](#5-why-these-must-be-build-time-variables)
6. [Deploy](#6-deploy)
7. [Confirm the API is pointed at this frontend](#7-confirm-the-api-is-pointed-at-this-frontend)
8. [Verify: the checks only a browser can make](#8-verify-the-checks-only-a-browser-can-make)
9. [Search engines: only production is indexable](#9-search-engines-only-production-is-indexable)
10. [Preview deployments will not be able to sign in](#10-preview-deployments-will-not-be-able-to-sign-in)
11. [Images](#11-images)
12. [Troubleshooting](#12-troubleshooting)
13. [Retiring the old MVP project](#13-retiring-the-old-mvp-project)
14. [The back-office apps: admin, staff and driver](#14-the-back-office-apps-admin-staff-and-driver)
- [Appendix A: commands](#appendix-a-commands)
- [Appendix B: the deployment checklist](#appendix-b-the-deployment-checklist)

---

## 1. The two environments

| | Production | Staging |
|---|---|---|
| Site | `https://kuyashfarm.com` (and `www.`) | `https://staging.kuyashfarm.com` |
| API | `https://api.kuyashfarm.com/api/v1` | `https://staging.api.kuyashfarm.com/api/v1` |
| Site hosting | Vercel project for production, Production Branch `main` | Separate Vercel project `kuyashfarm-staging`, Production Branch `staging` |
| API hosting | A VPS: the backend's `deploy/compose.yaml` behind Caddy | Render: the backend's `render.yaml`, deploying branch `staging` |

Staging is a **separate Vercel project**, not a preview of the production one.
Two reasons: production's environment variables cannot leak into a staging
build or the other way round, and Vercel can put sign-in protection on preview
URLs, which would block Paystack's redirect back and the staging smoke test.

Work merges to `staging`, both sides deploy it, and once it has been checked
there it merges to `main`.

Both sites and their APIs share the registrable domain `kuyashfarm.com`, so
every request between them is **same-site**. That is why the refresh cookie is
`SameSite=Lax` in both environments (§7). Advice elsewhere about
`SameSite=None` applies only to a frontend and API on different domains, which
is not our setup.

---

## 2. Before you start

| You need | Notes |
|---|---|
| A Vercel account with access to `dohoudaniel/kuyashfarm-frontend` | Hobby is enough |
| The API for that environment already live | `curl -s <API>/health/` returns `{"success": true, ...}` |
| DNS access for `kuyashfarm.com` | To point the site's domain at Vercel |
| Node 22 locally | What CI uses (`.github/workflows/ci.yml`); for the pre-flight checks in §6.1 |

This is a stock Next.js 16 App Router application. There is no `vercel.json`
and none is needed: Vercel detects Next.js and gets the build, output and
routing right on its own. Adding one would be a file to maintain that overrides
defaults you want.

The repository is an npm-workspaces monorepo (SA-1): the site is `apps/site`, and
the shared code it builds from is in `packages/`. Paths below such as
`next.config.ts`, `public/` and `.env.production.example` are inside `apps/site`.

---

## 3. Create the Vercel project

Vercel → **Add New** → **Project** → import `dohoudaniel/kuyashfarm-frontend`.

| Setting | Value |
|---|---|
| Project name | Staging: `kuyashfarm-staging`. Production: any name; the custom domain is what matters |
| Framework Preset | Next.js (detected) |
| Root Directory | `apps/site` (the repository is an npm-workspaces monorepo since SA-1; the site is one app in it) |
| Include files outside the Root Directory | On (the default). The site builds from `packages/*` |
| Build / Output / Install Command | defaults (`next build`; Vercel installs from the root lockfile) |
| Node.js Version | 22.x, matching CI |

Do **not** click Deploy yet. Set the environment variables first (§4), then:

1. **Settings → Git → Production Branch:** `main` for production, `staging`
   for the staging project.
2. **Settings → Domains:** add `kuyashfarm.com` and `www.kuyashfarm.com`
   (production) or `staging.kuyashfarm.com` (staging), and add the DNS records
   Vercel shows. Production's canonical address is `https://kuyashfarm.com`,
   the value of `SITE_URL`, so let `www.` redirect to it.

---

## 4. Environment variables

Project → Settings → **Environment Variables**, environment **Production**. In
the staging project, "Production" means staging: it is the environment its
`staging` branch builds in.

### 4.1 Required

| Variable | Production project | Staging project |
|---|---|---|
| `API_URL` | `https://api.kuyashfarm.com/api/v1` | `https://staging.api.kuyashfarm.com/api/v1` |
| `SITE_URL` | `https://kuyashfarm.com` | `https://staging.kuyashfarm.com` |
| `SESSION_HINT_COOKIE` | leave unset (`kuyash_session`) | `kuyash_session_staging` |

**The names have no `NEXT_PUBLIC_` prefix** (owner decision, 10 December
2026). `next.config.ts` builds the ones in `PUBLIC_ENV` (`API_URL`,
`SITE_URL`, `GOOGLE_CLIENT_ID`, `SESSION_HINT_COOKIE`, `SENTRY_*`) into the
JavaScript the browser downloads, so **they are still public**: the browser
needs them to call the API. Vercel's Config type suits them; Secret also
works, but hides nothing from visitors. `REVALIDATE_SECRET` and
`SITE_SERVER_TOKEN` are the real secrets. The old `NEXT_PUBLIC_` names are still read when the new one is
unset, so a project not yet renamed builds the same site; once renamed,
delete the old ones.

`SESSION_HINT_COOKIE`: the readable signed-in hint the API sets.
Staging's API is `staging.api.kuyashfarm.com`, which is not under
`staging.kuyashfarm.com`, so staging shares the hint across `kuyashfarm.com`,
where production's site reads too. It uses its own name so the two never
overwrite each other; it must equal the backend's `SESSION_HINT_COOKIE_NAME`,
or every reload on staging signs people out.

**Both matter in ways that are not obvious:**

`API_URL`: the version prefix `/api/v1` is **included**, and there
is **no trailing slash**. Get the prefix wrong and every request 404s. There is
deliberately no production fallback: `packages/api/client.ts` throws on a production
build without it ("API_URL is not set") rather than silently
pointing at `localhost`, and it refuses `0.0.0.0` by name, because that is a
bind address no browser can connect to.

`SITE_URL` does two jobs:

- It builds absolute Open Graph and Twitter card URLs (`metadataBase` in
  `app/layout.tsx`, via `lib/site.ts`). Those **must** be absolute, because
  WhatsApp, Facebook and X fetch them from their own servers. Wrong, it fails
  silently and only off-site: the share card simply does not appear.
- **It decides whether search engines may index the build.** Only
  `https://kuyashfarm.com` or `https://www.kuyashfarm.com`, set explicitly,
  makes a build indexable. If production is built without it, the real shop
  tells Google to go away. §9.

### 4.2 Optional

| Variable | Value | Notes |
|---|---|---|
| `STORAGE_HOST` | The host of the farm's Supabase project, e.g. `abcd.supabase.co` | Set it for the site and the admin project. Only its photographs are resized and shown. Empty means any Supabase project is allowed. A value that is not one host stops the build |
| `SENTRY_DSN` | The frontend project's DSN | Empty means error tracking is off and nothing is sent anywhere. When set, the CSP's `connect-src` allows its ingest host automatically (`next.config.ts`). Set it, and the two below, on the site and the admin project; one Sentry project can take both. Reports are cleaned of emails, order numbers, ids and everything after a `?` before they leave (`packages/config/observability/sentry.ts`) |
| `SENTRY_ENVIRONMENT` | `production` / `staging` | Defaults to `production`, so **set `staging` in the staging project** or its errors are filed as production's |
| `SENTRY_TRACES_SAMPLE_RATE` | e.g. `0.1` | Defaults to `0.1` |
| `ADMIN_APP_URL`, `STAFF_APP_URL`, `DRIVER_APP_URL` | Production `https://admin.kuyashfarm.com` (and `staff.`, `driver.`); staging `https://staging.admin.kuyashfarm.com` (and so on) | **The site project only.** Sign-in sends each administrator, staff member or driver to their app (SA-5). Unset, that app's accounts sign in on the site as before, so set each one only once its app is live and the API's matching `*_APP_URL` is set (SA-3). Must share the site's domain |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | Unset is a working state: the Google button renders nothing at all rather than failing when pressed (`components/auth/GoogleSignInButton.tsx`). Leave it unset on staging |
| `REVALIDATE_SECRET` | `openssl rand -hex 32`, one per environment | **Server-only: never in `PUBLIC_ENV`.** Must equal the API's `REVALIDATE_SECRET`; the API's `FRONTEND_REVALIDATE_URL` must be this site's `/api/revalidate`. Then a back-office save shows on the next page load. Unset, `/api/revalidate` answers 503 and edits appear 60 to 300 seconds later |
| `SITE_SERVER_TOKEN` | `openssl rand -hex 32`, one per environment | **Server-only: never in `PUBLIC_ENV`.** Must equal the API's `SITE_SERVER_TOKEN` (P8-A-1). The site's server sends it on its reads, and the API gives page renders their own rate-limit bucket (`THROTTLE_SITE_SERVER`, 1200/min). Unset, every visitor's render counts as one anonymous visitor, and a busy minute makes pages fail with errors |
| `SITE_PHOTOS_SOURCE` | `builtin` or `api` | **Server-only.** `builtin` shows the photographs shipped with the site and never asks the API; use it until the `site-media` bucket exists and photographs have been chosen in the back office, then set `api` and redeploy. Unset means `api` (`packages/site-kit/site-photos/fetch.ts`) |

Sentry is configured in `lib/observability/sentry.ts` and initialised by
`instrumentation.ts` (server) and `instrumentation-client.ts` (browser). It
sends no personal data (`sendDefaultPii: false`).

`.env.production.example` lists the same variables with their reasoning.

### 4.3 What must never go here

Everything in `PUBLIC_ENV` (`next.config.ts`), and anything named
`NEXT_PUBLIC_*`, is inlined into the JavaScript every visitor downloads,
**regardless of which component reads it or who that component renders
for**. There is no such thing as a public variable that only admins see.

So: no service-role key, no `DATABASE_URL`, no Paystack secret key, no Brevo
key, no SMTP credential, no admin path. Those belong in the API's environment.

`npm run check:bundle` (run in CI after the build) fails on secret-shaped
values in the client bundle. It exists because `NEXT_PUBLIC_ADMIN_URL` once
shipped the back-office path to every anonymous visitor; the admin path now
comes from `/auth/me/` as `admin_url` and is `null` for anyone who is not
back-office.

### 4.4 Never set this one

`NEXT_PRERENDER_OFFLINE` is set by CI and by `playwright.config.ts`, which build
with no API reachable. It never belongs in a real deployment. (Today no code
reads it: `fetchPublic()` in `packages/api/client.ts` degrades on any failure
whether or not it is set. Keep it out anyway, so a deployment never depends on
what the flag might do again.)

---

## 5. Why these must be *build-time* variables

`API_URL` is read in `next.config.ts` at build time and used to
build the Content-Security-Policy, specifically `connect-src` and `img-src`:

```js
`connect-src 'self' ${apiOrigin}`
```

The CSP is baked into the deployment. If the build ran with the wrong value, or
with an older value than the one now in the dashboard, the deployed site's CSP
forbids the browser from talking to the API it is meant to use. Every request
is blocked before it is sent. The page renders; nothing works; the API log is
empty because no request was ever made. The only evidence is a CSP violation in
the browser console.

Vercel exposes environment variables to the build, so this works if you set
them before deploying. After changing one, **rebuild**: Deployments → ⋯ →
**Redeploy**, with "Use existing Build Cache" **unchecked**. Changing the value
in the dashboard alone does nothing to the deployment already serving.

The same build-time read decides `upgrade-insecure-requests`, which is emitted
only when the API URL is HTTPS. Both of our APIs are HTTPS, so this is correct
automatically; it is why pointing a production build at an `http://` API would
turn every request into an upgraded one aimed at a dead port.

`SITE_URL` is baked in the same way, along with the indexing
decision (§9) and the Sentry settings.

---

## 6. Deploy

### 6.1 Run the checks locally first

Vercel's build runs `next build` and nothing else: no linting, no tests. CI
(`.github/workflows/ci.yml`) runs the full set on every pull request and on
pushes to `main`, `staging` and `dohoudaniel`. CI is currently blocked by
GitHub billing, so until that is fixed these local checks are the only gate.
To run them yourself:

```bash
npm ci
npx tsc --noEmit
npx eslint .
npm test              # vitest; on Node >= 25 prefix NODE_OPTIONS=--no-experimental-webstorage
API_URL=https://staging.api.kuyashfarm.com/api/v1 npm run build
npm run check:bundle  # after a build: no secrets in the client JS
```

### 6.2 Deploy

Push to the project's Production Branch (`main` or `staging`), or click Deploy.
Watch the build log for `Compiled successfully` and the route table, and for
any `[api] … unavailable … rendering without it` warnings (§12).

### 6.3 What "ƒ" and "○" mean in that table

- `○ (Static)`: prerendered at build time. `/categories` is one of these.
- `ƒ (Dynamic)`: rendered per request.

If a route you expect to be static shows as dynamic, something in it read a
request-time value.

---

## 7. Confirm the API is pointed at this frontend

The API needs to know the site's origin, or the browser blocks every request
and email links point nowhere. These live on the API side:

| | Production (VPS, `/etc/kuyash/production.env`) | Staging (Render, set by `render.yaml`) |
|---|---|---|
| `FRONTEND_URL` | `https://kuyashfarm.com` | `https://staging.kuyashfarm.com` |
| `CORS_ALLOWED_ORIGINS` | `https://kuyashfarm.com,https://www.kuyashfarm.com` | `https://staging.kuyashfarm.com` |
| `CSRF_TRUSTED_ORIGINS` | same as CORS | same as CORS |
| `REFRESH_COOKIE_SAMESITE` | `Lax` | `Lax` |
| `REFRESH_COOKIE_SECURE` | `True` | `True` |

Scheme included, **no trailing slash**. Staging's values are written as
`value:` in the backend's `render.yaml`, so change them in that file, not in
the Render dashboard, which a blueprint sync would revert. The backend guide §6
explains all three mechanisms.

A CORS rejection happens at the browser's preflight, so the request never
reaches Django and nothing appears in any server log; only the browser console
shows it. Confirm from the command line before moving on:

```bash
SITE=https://staging.kuyashfarm.com
API=https://staging.api.kuyashfarm.com/api/v1

curl -s -I -X OPTIONS $API/products/ \
  -H "Origin: $SITE" \
  -H "Access-Control-Request-Method: GET" \
  -H "Access-Control-Request-Headers: x-cart-session,idempotency-key"
```

You want `Access-Control-Allow-Origin` naming the site, and both requested
headers echoed back in `Access-Control-Allow-Headers`.

---

## 8. Verify: the checks only a browser can make

Automated checks pass on plenty of broken deployments. **These need real
DevTools; curl cannot see any of them.** On staging, `npm run test:e2e:staging`
automates most of this list (Appendix A); the runbook's §9 is the full manual
smoke test, in Chrome and in real Safari.

### 8.1 The console must be clean

Open the site with DevTools on the **Console** tab.

A CSP violation here is the §5 failure. A *partial* CSP failure looks like
this: if `script-src` were wrong, the App Router's inline RSC payload would be
blocked, React would fail to hydrate with **error #412**, and the page would
paint correctly while every button on it did nothing. A page that looks perfect
is not evidence.

### 8.2 Sign in, then reload, then open a second tab

The single most important check. If you are signed out by the reload, go back
to §7: the refresh cookie is not being sent.

Then **Application → Cookies** (on the API's domain) and confirm
`refresh_token` is `HttpOnly`, `Secure`, `SameSite=Lax`.

### 8.3 Add to basket while signed out

This exercises the `X-Cart-Session` header, which must be in the API's
`CORS_ALLOW_HEADERS`. If it is missing, the browser's preflight fails and no
guest can add anything to a basket, and because a preflight failure is a
*network* error, nothing is logged anywhere.

### 8.4 Register, and read the email

Confirm it arrives, and that the verification link points at this site rather
than `localhost:3000`. That covers `FRONTEND_URL` and whether the API's Celery
worker is running.

### 8.5 Check the network tab once

Filter to Fetch/XHR and confirm requests go to the right API over HTTPS, and
that responses carry the `{success, message, data, errors}` envelope.

---

## 9. Search engines: only production is indexable

`lib/site.ts` (`isIndexable`) allows indexing only when the build's
`SITE_URL` is exactly `https://kuyashfarm.com` or
`https://www.kuyashfarm.com`. Every other build (staging, previews, local
builds, the old MVP project, and **a production build missing the variable**)
serves:

- a `robots.txt` that disallows everything and names no sitemap (`app/robots.ts`);
- `X-Robots-Tag: noindex, nofollow` on every response (`next.config.ts`);
- `noindex, nofollow` page metadata (`app/layout.tsx`).

It fails safe on purpose: a missing variable costs a deploy's search traffic,
where the opposite default would let a copy of the shop, with a checkout
pointing at a non-production API, be listed beside the real one.
`tests/staging-noindex.test.ts` pins it.

Check after every production deploy:

```bash
curl -s https://kuyashfarm.com/robots.txt          # Allow: /  and a Sitemap: line
curl -sI https://kuyashfarm.com | grep -i x-robots-tag   # nothing
curl -sI https://kuyashfarm.com/admin | grep -i x-robots-tag
# X-Robots-Tag: noindex, nofollow   (the back office is never indexable)
```

On staging, all three should say noindex or `Disallow: /`.

---

## 10. Preview deployments will not be able to sign in

Vercel gives every preview deployment its own URL. The API's
`CORS_ALLOWED_ORIGINS` is an explicit allow-list, so those origins are not on
it, and cannot be: you cannot list a URL that does not exist yet.

So on a preview, anything public that was prerendered renders, and anything
needing the API from the browser fails.

This is the correct trade. The alternative is a wildcard CORS origin on an API
that sets `CORS_ALLOW_CREDENTIALS = True`, which would let any subdomain of
`vercel.app`, including someone else's project, make credentialed requests to
the API. A working shared environment is what the staging project is for.

---

## 11. Images

`next.config.ts` allows `next/image` to load from two remote sources: the API
host (derived from `API_URL`) and the Supabase project named by `STORAGE_HOST`,
under `/storage/v1/` (any Supabase project until it is set). Uploaded product
photographs come back as Supabase Storage URLs or from the API, so both are
covered.

Everything else is served from this origin. The marketing photographs are
stock images stored as WebP in `public/images/stock/`; `MANIFEST.json` beside
them records each file's Unsplash source, for licensing and for swapping in
owned photography. `images.unsplash.com` was removed from the config on
purpose: a hotlink added later would work nowhere, instead of working in
development and hanging in production.

`dangerouslyAllowLocalIP` is on only outside production. It is keyed to
`NODE_ENV`, which `next build` sets to `production`. It exists because Next 16
refuses to optimise images on private addresses: correct as an SSRF defence,
and wrong for local development where the API is on `localhost`.

---

## 12. Troubleshooting

| Symptom | Cause |
|---|---|
| Build fails with `API_URL is not set` | The variable is missing for the environment being built. §4.1. |
| Site loads, every API call blocked, console shows CSP violations | `API_URL` was wrong **at build time**. Fix it, then redeploy **without** the build cache (§5). |
| Site loads, API calls fail as network errors, API log is empty | CORS. The request never reached Django. §7. |
| Sign-in works, reload signs you out | The refresh cookie is not sent: check `REFRESH_COOKIE_SAMESITE`/`_SECURE` and that site and API are both on `kuyashfarm.com`. §7. |
| Guests cannot add to basket | `X-Cart-Session` missing from `CORS_ALLOW_HEADERS`. §8.3. |
| Page paints but nothing is clickable | React did not hydrate. Check the console for CSP error #412. §8.1. |
| Production does not appear in Google; `robots.txt` says `Disallow: /` | `SITE_URL` missing or not exactly `https://kuyashfarm.com`. §9. |
| Share previews show no image | `SITE_URL` wrong or missing. Only reproducible off-site. |
| Shop or academy empty, with a banner saying live data is unavailable | The API was unreachable at build time or is now. See below. |
| Images 404 or 400 | Host not in `images.remotePatterns`. §11. |
| Everything works on the site, nothing works on a preview URL | Expected. §10. |
| Build succeeds locally, fails on Vercel | Usually case sensitivity: macOS is case-insensitive, Vercel's builders are not. Check import paths. |

### A build with the API down does not fail

Public list fetches (categories, products, academy programmes and classes,
blog, store settings) go through `fetchPublic()` with an `offlineFallback`. Any
failure (connection error, timeout after 8 seconds, non-2xx, or a body that is
not the envelope) renders the fallback instead and logs
`[api] <url> unavailable (<reason>) — rendering without it.` The root layout
asks `/health/` separately and shows `ApiStatusBanner` when the API is down.
The academy class pages' `generateStaticParams` returns `[]` on failure and
renders those routes on demand.

So the build succeeds and ships, but `/categories` (revalidated every 300
seconds) goes out empty until the next revalidation reaches a live API. Check
the API's `/health/` returns 200 before triggering a deploy, and read the build
log for those warnings.

---

## 13. Retiring the old MVP project

Before the `kuyashfarm.com` setup, this repository was deployed as a Vercel
project called `kuyashfarmsmvp` (`kuyashfarmsmvp.vercel.app`) against a Render
API called `kuyashfarmsmvpapi` (`kuyashfarmsmvpapi.onrender.com`). Neither is
part of the deployment any more:

- The Render service `kuyashfarmsmvpapi` is suspended.
- The Vercel project `kuyashfarmsmvp` is still connected to this repository
  and still builds every push to `main`, against the suspended API, so its
  shop and sign-in cannot work. Since `2ea4e5d` its builds are noindex (§9),
  because it does not set `SITE_URL` to production's.

To retire them (owner):

1. Vercel → `kuyashfarmsmvp` → Settings → **Delete Project**. This also stops
   it recreating the `Preview` and `Production` deployment environments on the
   GitHub repository; delete those afterwards (GitHub → Settings →
   Environments).
2. Render → `kuyashfarmsmvpapi` → Settings → **Delete Web Service**.

Any instruction that names `kuyashfarmsmvp`, `onrender.com` for production,
`kuyashfarms.com` (with an s) or `REFRESH_COOKIE_SAMESITE=None` describes that
old setup.

---

## 14. The back-office apps: admin, staff and driver

Spec 23 splits the back office into three apps in this repository, each its own
Vercel project, on its own host. They share the site's theme, components and
API layer (`packages/`), and the site's security headers (`packages/config`).

| App | Folder | Production | Staging | What it has |
|---|---|---|---|---|
| Admin | `apps/admin` | `admin.kuyashfarm.com` | `staging.admin.kuyashfarm.com` | every back-office screen; administrators only |
| Staff | `apps/staff` | `staff.kuyashfarm.com` | `staging.staff.kuyashfarm.com` | every screen except Staff, Tiers and states, Settings, System, Users and Newsletter |
| Driver | `apps/driver` | `driver.kuyashfarm.com` | `staging.driver.kuyashfarm.com` | today's round, for an account linked to a driver |

**Six Vercel projects**, one per app and environment. Create each as in §3,
with these differences:

| Setting | Value |
|---|---|
| Project name | for example `kuyashfarm-admin` and `kuyashfarm-admin-staging` |
| Root Directory | `apps/admin`, `apps/staff` or `apps/driver` |
| Include files outside the Root Directory | On (the default). The app builds from `packages/*` |
| Build / Output / Install Command | defaults |
| Node.js Version | 22.x |
| Production Branch | `main` (production), `staging` (staging) |

**Environment variables** (all three apps; both are built into the bundle, so
set them before the first build):

| Name | Production | Staging |
|---|---|---|
| `API_URL` | `https://api.kuyashfarm.com/api/v1` | `https://staging.api.kuyashfarm.com/api/v1` |
| `SITE_URL` | `https://kuyashfarm.com` | `https://staging.kuyashfarm.com` |
| `SESSION_HINT_COOKIE` | the site's value (unset) | the site's value (`kuyash_session_staging`) |
| `STAFF_APP_URL`, `DRIVER_APP_URL` (admin app only, optional) | `https://staff.kuyashfarm.com`, `https://driver.kuyashfarm.com` | `https://staging.staff.kuyashfarm.com`, `https://staging.driver.kuyashfarm.com` |

`SITE_URL` is required: sign-in, "View site", public pages and the site's
photographs (served through a rewrite of `/images/*`) are on the site. A
production build without it fails. Nothing else from §4 applies: the apps
have no `REVALIDATE_SECRET`, no Google sign-in and no Sentry yet.

**Domains:** Settings → Domains → add the app's host, then add the record
Vercel shows at your DNS (SA-4). Each app refuses indexing on every response
and serves a disallow-all `robots.txt`.

**Signing in to the apps** needs three things per environment, in this order:

1. The app is live on its host (above).
2. The API knows it: `ADMIN_APP_URL`, `STAFF_APP_URL` or `DRIVER_APP_URL` on
   the Render service (SA-3, CORS and CSRF).
3. The **site** project has the same variable (§4.2), so sign-in sends each
   account to its app (SA-5). Redeploy the site after setting it: the value is
   built in.

Step 3 also moves the site's old addresses (SA-6): `/admin/*` redirects
permanently to the same screen on the admin app, and `/driver` to the driver
app, so bookmarks and emailed links keep working. A member of staff or a
driver who follows an old `/admin` link lands on the admin app, which offers
their own app at the same screen when the admin app has `STAFF_APP_URL` and
`DRIVER_APP_URL`. Until step 3, accounts sign in on the site as before and the
back office stays at `/admin`. The back-office pages leave the site once
production's apps are live (SA-6, step two).

Locally: `npm run dev -w @kuyash/admin` (port 3001), `-w @kuyash/staff`
(3002), `-w @kuyash/driver` (3003); `npm run build:apps` builds all three.

---

## Appendix A: commands

### The staging smoke test

`npm run test:e2e:staging` (`playwright.staging.config.ts`,
`e2e/staging/smoke.spec.ts`) drives the **deployed** staging site in Chromium
and WebKit. It starts no server. It checks API health and the CORS preflight
for the site's real origin, that the build's CSP names the staging API with no
CSP errors, that search engines are kept out, that a guest basket survives
signing in and the session survives a reload and a second tab, and that a card
checkout reaches Paystack.

```bash
STAGING_CUSTOMER_EMAIL=… STAGING_CUSTOMER_PASSWORD=… npm run test:e2e:staging
```

| Variable | Default |
|---|---|
| `STAGING_URL` | `https://staging.kuyashfarm.com` |
| `STAGING_API_URL` | `https://staging.api.kuyashfarm.com/api/v1` |
| `STAGING_CUSTOMER_EMAIL`, `STAGING_CUSTOMER_PASSWORD` | none: one customer account created and verified by hand on staging |

It **refuses to run against a production host** (`kuyashfarm.com`,
`www.kuyashfarm.com`, `api.kuyashfarm.com`), because every run places a real,
unpaid card order. Never use `seed_e2e` accounts on staging: that command's
admin password is published in the backend repository. Completing the payment
on Paystack's page stays a manual step (runbook §9). The default
`npm run test:e2e` ignores `e2e/staging/`.

### Vercel CLI, if you prefer it to the dashboard

```bash
npm i -g vercel
vercel login
vercel link                                         # pick the project (production or kuyashfarm-staging)
vercel env add API_URL production       # prompts for the value
vercel env add SITE_URL production
vercel env ls                                       # confirm before building
vercel --prod --force                               # build and deploy WITHOUT the build cache
vercel ls                                           # deployments
vercel logs <deployment-url>                        # build and function logs
vercel rollback <deployment-url>                    # promote a previous deployment
```

### Verify the live site

```bash
SITE=https://kuyashfarm.com            # or https://staging.kuyashfarm.com

# The CSP must name the real API, not localhost. If it does not, the build
# had the wrong API_URL: rebuild without cache.
curl -sI $SITE | grep -i content-security-policy | tr ';' '\n' | grep connect-src

# Indexing: production allows it, everything else refuses (§9).
curl -s $SITE/robots.txt
curl -sI $SITE | grep -i x-robots-tag

# The back office is never indexable.
curl -sI $SITE/admin | grep -i x-robots-tag        # X-Robots-Tag: noindex, nofollow
```

Everything else worth checking needs a real browser: §8.

---

## Appendix B: the deployment checklist

```
Before the first deploy
  [ ] API is live: <API>/health/ returns 200
  [ ] npx tsc --noEmit, npx eslint ., npm test clean (locally while CI is blocked)
  [ ] npm run build and npm run check:bundle clean

Vercel project
  [ ] Production project for kuyashfarm.com, or kuyashfarm-staging for staging
  [ ] Root Directory = apps/site, files outside it included, Node 22.x
  [ ] Production Branch = main (production) / staging (staging)
  [ ] API_URL set (with /api/v1, no trailing slash) BEFORE first build
  [ ] SITE_URL set: exactly https://kuyashfarm.com on production
  [ ] SENTRY_ENVIRONMENT=staging on the staging project
  [ ] REVALIDATE_SECRET set (server-only), same value as the API's
  [ ] SITE_SERVER_TOKEN set (server-only), same value as the API's
  [ ] No secrets in any public variable (PUBLIC_ENV in next.config.ts)
  [ ] NEXT_PRERENDER_OFFLINE not set
  [ ] Domain(s) added and DNS records in place
  [ ] Deployed

API side
  [ ] FRONTEND_URL, CORS_ALLOWED_ORIGINS, CSRF_TRUSTED_ORIGINS name this site
  [ ] REFRESH_COOKIE_SAMESITE=Lax, REFRESH_COOKIE_SECURE=True
  [ ] FRONTEND_REVALIDATE_URL=<site>/api/revalidate and REVALIDATE_SECRET match this project
  [ ] SITE_SERVER_TOKEN matches this project

After deploying
  [ ] Console free of CSP violations
  [ ] Signed in, reloaded, opened a second tab: still signed in
  [ ] refresh_token cookie is HttpOnly + Secure + SameSite=Lax
  [ ] Guest can add to basket
  [ ] Registration email arrives, link points at this site
  [ ] robots.txt / X-Robots-Tag as §9 expects for this environment
  [ ] /admin returns X-Robots-Tag: noindex
  [ ] Staging only: npm run test:e2e:staging passes

Once
  [ ] Old kuyashfarmsmvp Vercel project and kuyashfarmsmvpapi Render service deleted (§13)
```
