# Kuyash Integrated Farm — Frontend

The customer-facing web app and back office: shop, checkout, orders, saved
items, wholesale and distributor applications, the blog, and the Kuyash Farm
Academy. Next.js 16 (App Router), React 19, TypeScript and Tailwind v4.

This repository is **frontend only**. The API is a separate Django project,
[`kuyashfarm-backend`](https://github.com/dohoudaniel/kuyashfarm-backend).

Two sources decide what goes in it:

- **The visual layer follows the design system**,
  `product-docs/09_DESIGN_SYSTEM_SPEC.md`, through the tokens in
  `packages/theme/globals.css` and the components in `packages/ui/`. The design
  began as Ejiro's (`ejirocastro/kuyashfarm`, git remote `upstream`), whose later
  changes are merged only when the owner asks.
- **The data layer follows the API contract.** `packages/api/schema.d.ts` is
  generated from the backend's OpenAPI schema (`npm run api:sync`), and
  everything that talks to the backend goes through `packages/api/` (`@kuyash/api`). The first design's own
  data layer (a `localStorage` cart, a mock admin, a fake checkout) is never
  copied; `apps/site/tests/no-fake-flows.test.ts` fails if any of it comes back.

`CLAUDE.md` has the full rule. Deployment is in `DEPLOYMENT-GUIDE.md`.

## Quick start

```bash
npm install
cp apps/site/.env.example apps/site/.env.local   # API_URL, SITE_URL
npm run dev                    # http://localhost:3000
```

The repository is an npm-workspaces monorepo (SA-1): the site is `apps/site`,
and the code it shares is in `packages/` (`theme`, `ui`, `api`, `auth`). Run
the scripts below from the root. `CLAUDE.md` has the layout.

Start the backend first (`http://localhost:8000` by default): almost every
page reads from it. If it is down, public pages still render, without their
live data, and a banner says so (`apps/site/components/layout/ApiStatusBanner.tsx`).

On Node 25 or later, run the unit tests with
`NODE_OPTIONS=--no-experimental-webstorage` (see `CLAUDE.md`). CI uses Node 22.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build. Needs `API_URL` |
| `npm start` | Serve the production build |
| `npm run lint` | eslint |
| `npm test` | Vitest |
| `npm run test:watch` | Vitest in watch mode |
| `npm run check:bundle` | After a build: fails if anything secret-shaped reached the client JS |
| `npm run test:e2e` | Playwright against a local build and a real API, in Chromium and WebKit |
| `npm run test:e2e:ui` | Playwright in its UI mode |
| `npm run test:e2e:staging` | Playwright against the deployed staging site (`DEPLOYMENT-GUIDE.md`, Appendix A) |
| `npm run api:sync` | Copy `../kuyashfarm-backend/openapi.yaml` and regenerate `packages/api/schema.d.ts` |
| `npm run api:check` | Fail if `schema.d.ts` is stale |
| `npx tsc --noEmit` | Typecheck |

CI (`.github/workflows/ci.yml`) runs on every pull request and on pushes to
`main`, `staging` and `dohoudaniel`: dependency audit, lint, typecheck, unit
tests, build, bundle scan, the end-to-end suite against a real API checked out
from the backend repository, and a gitleaks secret scan.

## How it talks to the API

Everything goes through `packages/api/` (`@kuyash/api`). There is no second data plane: products,
carts, orders, saved items, applications and bookings all live on the server.

- **`client.ts`** is the only place that calls `fetch` for authenticated
  traffic. It holds the access token **in memory** (never `localStorage`, which
  any injected script can read), appends the trailing slash Django requires,
  unwraps the `{success, message, data, errors}` envelope, and refreshes
  **single-flight** on a 401: refresh tokens rotate and blacklist on use, so
  two concurrent refreshes would invalidate each other and sign the user out at
  random.
- **`fetchPublic()`** is what Server Components use. It is deliberately
  separate: the `apiClient` singleton lives in module scope, and on the server
  module scope is shared across concurrent requests, so using it for user data
  would leak one visitor's session into another visitor's page. List fetches
  pass an `offlineFallback`, so an unreachable API degrades a page instead of
  breaking it; detail fetches do not.
- The refresh token is an **HttpOnly cookie** set by the API, so every request
  sends `credentials: 'include'`. Site and API share the registrable domain
  `kuyashfarm.com`, which is what lets a `SameSite=Lax` cookie travel.

Things the client must not do, because the server already does them: compute a
price, add up a cart, decide whether stock is available, or decide what a user
is entitled to. `unit_price` in a response is already what *that* caller pays.

### Environment

`.env.production.example` (deployment) lists every variable with its
reasoning; `.env.example` (development) lists the ones a local build needs and
leaves Sentry out. In short:

| Variable | |
|---|---|
| `API_URL` | Required for a production build; no fallback, because a silent default to localhost means a misconfigured deploy fails in front of a customer. Development defaults to `http://localhost:8000/api/v1` |
| `SITE_URL` | Absolute URLs for metadata, `robots.txt` and the sitemap. **Only `https://kuyashfarm.com` (or `www.`) makes a build indexable**; every other build is noindex (`apps/site/lib/site.ts`) |
| `SENTRY_DSN`, `_ENVIRONMENT`, `_TRACES_SAMPLE_RATE` | Optional error tracking. Off without a DSN |
| `GOOGLE_CLIENT_ID` | Optional. Unset, the Google button renders nothing |

All are read at build time and inlined (`PUBLIC_ENV` in `next.config.ts`;
the names dropped their `NEXT_PUBLIC_` prefix on 10 December 2026, and the
old names still work as a fallback). Nothing secret belongs in one: they are
in the JavaScript every visitor downloads, regardless of which component
reads the value.
`npm run check:bundle` enforces this after a build; it exists because
`NEXT_PUBLIC_ADMIN_URL` once shipped the back-office path to every anonymous
visitor.

### Money

Amounts arrive as decimal strings (`"7500.00"`) because a float cannot
represent ₦0.10. Render with `formatPrice()`; never sum them as numbers.

### Browser storage

Only these keys are written, and each earns its place:

| Key | Store | Why |
|---|---|---|
| `kuyash_cart_session` | local | The guest basket's id, sent as `X-Cart-Session`. The basket itself is on the server |
| `kuyash_recently_viewed` | local | The "recently viewed" strip on product pages |
| `kuyash_guest_order` | **session** | A guest returning from Paystack has no session; the API needs the email to prove the order is theirs |
| `kuyash_guest_registration` | **session** | The same, for an academy booking |
| Google sign-in state | **session** | The OAuth `state` check, for the length of the redirect |

The guest keys are `sessionStorage` on purpose: they die with the tab rather
than leaving an email address on a shared machine.

## Routes

```
/                                    landing
/about  ·  /contact                  /contact posts to the API's contact endpoint
/categories                          category index
/shop/[category]                     product listing
/shop/[category]/[product]           product detail
/saved                               saved items (signed in)
/checkout                            quote-driven; no card fields ever
/checkout/confirm                    where Paystack returns the customer
/orders  ·  /orders/[orderNumber]    history and detail; guests are recognised
                                     by the tab-scoped kuyash_guest_order key
/orders/[orderNumber]/receipt        printable receipt
/login  ·  /register
/forgot-password  ·  /reset-password verified against the API, not the client
/verify-email
/profile                             profile, addresses, applications, bookings
/become-wholesaler                   wholesale application
/become-distributor                  distributor application
/academy                             programmes and the live class schedule
/academy/programs                    programme catalogue
/academy/classes/[slug]              class detail and seat booking
/academy/registrations/[reference]   booking receipt
/academy/dashboard                   a student's classes, registrations and payments
/blog  ·  /blog/[slug]
/services/<name>                     seven service pages (crop-vegetable-production,
                                     fish-farming, groundnut-oil-production, livestock,
                                     palm-oil-production, paper-crate-manufacturing, poultry)
/projects/<name>                     four project pages (palm-oil-refinery,
                                     slaughter-house, soap-tissue-factory, water-factory)
/admin  ·  /admin/*                  React back office (staff only)
/driver                              delivery run, built for a phone
/accept-invitation                   staff invitation
/newsletter/confirm  ·  /newsletter/unsubscribe   double opt-in
/privacy  ·  /terms  ·  /cookies     legal
/robots.txt  ·  /sitemap.xml         app/robots.ts, app/sitemap.ts
```

`next.config.ts` also redirects DESIGN's links that have no page here: `/shop`
and `/shop/all` to `/categories`, `/services` to `/#services`, and
`/admin/wholesale-applications` to `/admin/applications`.

Interactive pages split into `page.tsx` (Server Component, metadata) and a
`*Client.tsx`. Many routes carry sibling `loading.tsx` and `error.tsx`; keep
them if you move a route.

**The header and footer are mounted once, in the root layout**, by
`apps/site/components/layout/SiteChrome.tsx`. Do not add `<Navbar />` or `<Footer />` to
a page. They used to live in twenty-four pages, and because a component inside
a page remounts on every client-side navigation, the Navbar refetched the cart
on *every page view* and the header re-animated each time. `SiteChrome` renders
nothing on `/admin` and `/driver`, which bring their own chrome.

`/admin` is guarded by `AdminGuard`, which is **not** a security boundary and
says so in its own docstring: it exists so a customer who wanders there sees
an explanation rather than a page full of 403s. Every `/staff/*` endpoint
enforces permissions server-side, and that is what protects the data.

## Design tokens

Tailwind v4 via `@import "tailwindcss"`; there is no `tailwind.config`. Tokens
are CSS variables in `packages/theme/globals.css`, exposed through `@theme inline`.

| Token | Value | Used for |
|---|---|---|
| `primary-dark` | `#1a3d2b` | Hero overlays, footer, pressed states |
| `primary` | `#2d5f3f` | The brand. Buttons, links, headings |
| `secondary` | `#4a7c59` | Hover on primary |
| `accent` | `#6b9d7a` | Supporting marks, quiet text on dark |
| `mist` | `#eef5f1` | Pale green wash behind cards and chips |
| `edge` | `#c6dece` | The border that goes with `mist` |
| `ink` | `#080f0a` | Headings. Near-black with a green cast |
| `cream` | `#faf8f5` | Page background on marketing sections |
| `earth` | `#8b6f47` | Harvest accent |
| `wheat` | `#e8d5a3` | Harvest accent, light |

Headings use Playfair Display, body uses Inter. Combine classes with `cx()`
(`packages/ui/cx.ts`).

**Use the token, not the hex.** The deliberate exceptions:

- `apps/site/app/opengraph-image.tsx` and `apps/site/app/manifest.ts` render outside a browser
  (Satori, or a JSON manifest), where CSS custom properties do not exist.
- `apps/site/components/auth/GoogleSignInButton.tsx` uses Google's own mark, which their
  branding guidelines do not permit recolouring.

**Semantic colour is not brand colour**, and the distinction is deliberate.
Success banners stay Tailwind's green, errors stay red, and the approve/reject
pair in the back office stays green/red, because that pair has to read as
go/stop.

### The tab icons are static PNGs, on purpose

`app/icon.png` and `app/apple-icon.png` are committed binaries rather than
`ImageResponse` routes. A browser requests the favicon on every page load, so a
generated icon is a Satori render per page view in development, and under
`next dev` the route failed outright (`@vercel/og` threw
`Input buffer contains unsupported image format` after the first compile). To
change the mark, render new PNGs at the same sizes and replace the files.

## Tests

`npm test` runs Vitest and React Testing Library (`tests/`) over the parts
where a regression would be expensive and invisible: the HTTP client
(trailing slashes, envelope, single-flight refresh), cart races on sign-in,
guest ownership, money, the back office screens, the API schema being current,
that no fake flow from DESIGN has come back, and that non-production builds
are noindex.

`npm run test:e2e` drives a real browser against a real API, nothing mocked,
in Chromium and WebKit. `playwright.config.ts` builds the site itself and
serves it on `http://127.0.0.1:3100`, so the API must allow that origin in
`CORS_ALLOWED_ORIGINS`, run with the e2e seed data, and write mail to files the
suite reads verification links from. `CLAUDE.md` has the exact command and the
backend setup; CI's "End-to-end" job is the reference.

The specs in `e2e/` cover checkout, a full customer journey (the card steps,
which stop at Paystack's page, run only with `E2E_PAYSTACK=1` and a Paystack
test key on the API), signed-in flows,
the academy, the back office, disclosure (what an anonymous visitor can learn),
security headers, accessibility (axe), keyboard-only checkout, dead links, and
that every DESIGN route exists. `e2e/staging/` is the staging smoke test and is
not part of this run.

Before believing a failure:

- If a spec fails right after you edited source, `rm -rf .next` and rebuild.
  An incremental build can leave stale chunks that Playwright then serves.
- Filter locators on `:visible` when a page can be mid-navigation. React
  briefly holds both the outgoing and incoming trees in the DOM, so plain
  selectors intermittently match twice and trip strict mode.
- In WebKit, type into a form only after `hydrated()` (`apps/site/e2e/hydrated.ts`).

## Security headers

Set in `next.config.ts` under `headers()`, on **every** route: a header that
applies to most routes protects nothing, because an attacker picks the route it
does not apply to.

| Header | What it stops |
|---|---|
| `Content-Security-Policy` | Injected script phoning home; `/admin` being framed |
| `X-Frame-Options: DENY` | The same, for browsers predating `frame-ancestors` |
| `X-Content-Type-Options` | A browser second-guessing a declared type on an upload |
| `Referrer-Policy` | Order references and reset tokens leaking in `Referer` |
| `Permissions-Policy` | Embedded content asking for camera, mic or location |
| `Strict-Transport-Security` | Downgrade to plain HTTP |
| `X-Robots-Tag: noindex, nofollow` | On `/admin` always; on every route of a non-production build |

### Two things to know before you touch the CSP

**A CSP is the only header here that can break the product, and it breaks it
invisibly.** The App Router streams its RSC payload through inline `<script>`
tags. Under `script-src 'self'` the browser blocks every one of them: the HTML
paints, React fails to hydrate with error #412, and every button on the page is
dead while the page looks fine. **`curl` cannot see this**; only a browser
enforces CSP. `apps/site/e2e/security-headers.spec.ts` drives a real one and fails on any
violation or page error; run it after any change here.

`'unsafe-inline'` on `script-src` is therefore deliberate, and the full
reasoning is in `next.config.ts`. A per-request nonce from middleware is the
alternative and was rejected because middleware makes every matched route
render dynamically, and most of this site is static marketing meant to be
served from cache. Revisit that if a third-party script or a rich-text field is
ever introduced.

**`upgrade-insecure-requests` is emitted only when the API is HTTPS.** It
rewrites every `http://` subresource, including API calls. A production build
pointed at an http API, which is exactly what the Playwright suite does, would
have every request upgraded to a port nothing is listening on.

`connect-src` names the API origin and, when a Sentry DSN is set, Sentry's
ingest host. Both are read at build time.

---

## Known gaps

- **The stock photographs are not ours.** They are self-hosted now
  (`public/images/stock/`, sources in `MANIFEST.json`) rather than hotlinked,
  but they are still Unsplash photographs of other farms awaiting owned
  photography.
- **`SOCIAL_LINKS` is empty**, so the footer renders no social icons. Fill in
  `apps/site/lib/constants.ts` with the real accounts and they appear.
- **The legal pages await legal review.** `/privacy`, `/terms` and `/cookies`
  describe what this system does and carry a visible "Awaiting legal review"
  banner. They are documentation of the software, not lawyer-drafted policy.
- **Completing a Paystack payment is not automated.** The end-to-end suites
  reach Paystack's hosted page; paying on it, and the webhook marking the
  order paid, are checked by hand on staging.
- **CI is not running at the moment.** GitHub Actions is blocked by the
  account's billing, so run the checks locally before merging
  (`DEPLOYMENT-GUIDE.md` §6.1, and `CLAUDE.md` for the end-to-end command).
