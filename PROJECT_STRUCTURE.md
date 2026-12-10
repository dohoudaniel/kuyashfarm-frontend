# Project structure

Where things live in the Next.js app, and the rules that decide where new code
should go.

> **Regenerated 2026-12-07 from `git ls-files`.** The previous version
> (2026-07-28) predated the Phase 0 merge of DESIGN (`ejirocastro/kuyashfarm`),
> so it was missing the blog, saved items, the about, contact, project and
> service pages, Sentry and the staging tooling.

## Layout

> **Since SA-1 (spec 23) this is an npm-workspaces monorepo.** The tree below
> is `apps/site/` (`@kuyash/site`), except for what moved into packages:
> `app/globals.css` and `lib/tokens.ts` → `packages/theme/`; `components/ui/`
> and `lib/utils.ts` → `packages/ui/`; `lib/api/` (but `blog.ts` and
> `site-photos.ts`), `lib/uuid.ts`, `lib/blog-content.ts` and
> `lib/photo-upload.ts` → `packages/api/`; `lib/context/AuthContext.tsx` and
> `lib/safe-redirect.ts` → `packages/auth/`. Import them as `@kuyash/<package>/<file>`.

```
kuyashfarm-frontend/apps/site/        # the site; shared code is in ../../packages
├── app/                              # App Router. One directory per route.
│   ├── layout.tsx                    # Root layout: fonts, metadata (incl. robots),
│   │                                 #   providers, SiteChrome (header + footer, once)
│   ├── page.tsx                      # Landing page
│   ├── globals.css                   # Design tokens via @theme inline
│   ├── error.tsx  global-error.tsx  loading.tsx  not-found.tsx
│   ├── icon.png  apple-icon.png      # Static on purpose (README)
│   ├── opengraph-image.tsx           # Share card, generated at build time
│   ├── manifest.ts                   # Web app manifest
│   ├── robots.ts  sitemap.ts         # robots.txt disallows all off production
│   │
│   ├── about/  contact/              # DESIGN pages; contact posts to the API
│   ├── categories/                   # Category index
│   ├── shop/[category]/              # Product listing
│   │   └── [product]/                # Product detail
│   ├── saved/                        # Saved items (wishlist)
│   ├── checkout/                     # Quote-driven checkout
│   │   └── confirm/                  # Where Paystack returns the customer
│   ├── orders/                       # History
│   │   └── [orderNumber]/receipt/    # Detail and printable receipt
│   ├── profile/                      # Profile, addresses, applications, bookings
│   │
│   ├── login/  register/             # Auth
│   ├── forgot-password/  reset-password/  verify-email/
│   │
│   ├── become-wholesaler/            # Wholesale application
│   ├── become-distributor/           # Distributor application
│   │
│   ├── academy/
│   │   ├── programs/                 # Programme catalogue
│   │   ├── classes/[slug]/           # Class detail and seat booking
│   │   ├── registrations/[reference]/# Booking receipt
│   │   ├── dashboard/                # A student's classes and registrations
│   │   └── sections/                 # Sections of the academy landing page
│   ├── blog/  blog/[slug]/
│   ├── services/<seven named dirs>/  # crop-vegetable-production, fish-farming, …
│   ├── projects/<four named dirs>/   # palm-oil-refinery, water-factory, …
│   │
│   ├── admin/                        # React back office, staff only.
│   │   │                             #   AdminGuard is NOT the security
│   │   │                             #   boundary; the API is.
│   │   ├── AdminGuard.tsx  AdminShell.tsx  layout.tsx
│   │   └── academy/ analytics/ applications/ blog/ delivery/ inventory/
│   │       orders/ products/ settings/ staff/ subscribers/ system/ users/
│   ├── driver/                       # Delivery run, built for a phone
│   ├── accept-invitation/            # Staff invitation
│   ├── newsletter/confirm/  newsletter/unsubscribe/
│   └── privacy/  terms/  cookies/    # Legal, awaiting review, and says so
│
├── components/
│   ├── ui/                           # Button, Card, Container, Section, Heading,
│   │                                 #   FormField/Select/Textarea, StockBadge, …
│   ├── layout/                       # SiteChrome, Navbar (+ navbar/), Footer,
│   │                                 #   ApiStatusBanner, RouteProgress, PageTransition
│   ├── sections/                     # Landing-page and project-page sections
│   ├── shop/                         # ProductGrid, ProductDetailClient, SaveButton, …
│   ├── cart/                         # CartButton, CartDrawer
│   ├── orders/                       # BuyAgainButton
│   ├── account/                      # AddressForm, Avatar, TwoFactorSection,
│   │                                 #   BusinessDetailsSection, YourDataSection
│   ├── auth/                         # AuthShell, GoogleSignInButton
│   ├── admin/                        # DataScreen, Stat
│   ├── applications/                 # ApplicationForm (wholesale + distributor)
│   ├── notifications/                # NotificationBell
│   ├── legal/                        # LegalPage, the shell for the legal pages
│   ├── chat/                         # ChatWidget
│   ├── providers/                    # ClientProviders, mounted once in layout
│   └── ErrorBoundary.tsx
│
├── lib/
│   ├── api/                          # One module per domain. See below.
│   ├── context/AuthContext.tsx       # useAuth()
│   ├── store/                        # zustand: useCartStore (cache of the
│   │                                 #   server cart), useWishlistStore
│   ├── data/                         # Static copy only: academy, blog fallback,
│   │                                 #   catalog, crop-production, services
│   ├── observability/sentry.ts       # Sentry options; inert without a DSN
│   ├── site.ts                       # SITE_URL and the indexing rule (isIndexable)
│   ├── constants.ts                  # SITE_CONFIG, SOCIAL_LINKS
│   ├── tokens.ts                     # DESIGN's colour/type constants
│   ├── motion.ts                     # Shared animation timings
│   ├── recently-viewed.ts            # The recently-viewed strip (localStorage)
│   ├── registration.ts               # How the company RC number is shown
│   ├── validation.ts                 # Shared field rules (phone, address, …)
│   ├── uuid.ts                       # randomUUID with a secure fallback
│   ├── types.ts                      # Shared types
│   └── utils.ts                      # cn(), formatPrice()
│
├── tests/                            # Vitest specs (npm test)
├── e2e/                              # Playwright specs (real browser, real API)
│   └── staging/smoke.spec.ts         # Against the deployed staging site only
├── scripts/
│   ├── check-bundle-secrets.mjs      # npm run check:bundle
│   ├── api-schema.mjs                # npm run api:sync / api:check
│   └── measure-slow-3g.mjs           # Home page time-to-interactive on slow 3G
├── docs/                             # Back office, cart, wholesale guides
├── public/images/                    # stock/ (self-hosted photos + MANIFEST.json),
│                                     #   backgrounds/, screenshots/
├── instrumentation.ts                # Sentry, server and edge
├── instrumentation-client.ts         # Sentry, browser
├── next.config.ts                    # Images, redirects, security headers
├── playwright.config.ts              # Local e2e: builds, serves on :3100
├── playwright.staging.config.ts      # npm run test:e2e:staging
├── vitest.config.ts  eslint.config.mjs  postcss.config.mjs  tsconfig.json
├── .env.example  .env.production.example
└── .github/                          # workflows/ci.yml, dependabot.yml
```

Some files carry decisions rather than code, and are worth reading before
changing anything near them:

| File | Decision it encodes |
|---|---|
| `next.config.ts` | Why the CSP allows inline script, why `upgrade-insecure-requests` is conditional, why there is no Unsplash pattern. Getting the CSP wrong breaks the site silently. |
| `lib/site.ts` | Only a build for `https://kuyashfarm.com` is indexable; everything else fails safe to noindex |
| `lib/api/client.ts` | No production fallback for the API URL; `fetchPublic` degrades instead of failing |
| `components/layout/SiteChrome.tsx` | Why the header lives in the layout and not in pages |
| `app/admin/AdminGuard.tsx` | Why it is explicitly *not* the security boundary |

## Rules

### The visual layer follows DESIGN; the data layer follows the API contract

Markup, classes, copy and images come from DESIGN (`git fetch upstream` and
merge). Anything that talks to the backend follows the generated types in
`lib/api/schema.d.ts`. DESIGN's data layer (localStorage cart, mock admin under
`lib/features/`, fake checkout, hardcoded products) is never copied;
`tests/no-fake-flows.test.ts` enforces it. `CLAUDE.md` has the full list.

### Server Components by default

A route is a Server Component unless it needs state, effects or event handlers.
When it does, split it: `page.tsx` stays on the server and owns `metadata` and
data fetching; a sibling `*Client.tsx` carries `"use client"` and the
interactivity. `app/academy/classes/[slug]/` is the reference example.

### Keep the route boundaries

Many routes carry sibling `loading.tsx` and `error.tsx`. They are easy to lose
when moving a route around, and losing them turns a slow request into a blank
screen and a failed one into a crash.

### All network access goes through `lib/api/`

| Module | Covers |
|---|---|
| `client.ts` | `apiClient` singleton, `fetchPublic()`, `apiReachable()`, `ApiError`, `NetworkError` |
| `index.ts` | Barrel: each module under a namespace (`ordersApi.getOrder(…)`) |
| `auth.ts` | sign-in, registration, verification, reset, profile, addresses |
| `catalogue.ts` | categories and products |
| `cart.ts` | cart, quote, checkout |
| `orders.ts` | orders, payments |
| `wishlist.ts` | saved items |
| `applications.ts` | wholesale and distributor applications |
| `business.ts` | business profile and settlement accounts of approved accounts |
| `academy.ts` | programmes, classes, instructors, bookings |
| `blog.ts` | posts, with a static fallback when the API is unreachable |
| `newsletter.ts`, `contact.ts`, `notifications.ts` | the footer sign-up, the contact form, in-app notifications |
| `store-config.ts` | store settings the footer shows, fetched on the server |
| `admin.ts` | the back office |
| `guest-order.ts`, `guest-registration.ts` | tab-scoped guest ownership |
| `types.ts` | shared response types |
| `schema.d.ts`, `openapi.yaml` | generated contract and its source; `npm run api:sync`, never edited by hand |

Two rules that are not stylistic:

- **Never import `apiClient` into a Server Component.** It holds the access
  token in module scope, and on the server module scope is shared between
  concurrent requests: one visitor's session would leak into another
  visitor's page. Use `fetchPublic()`, which sends no credentials.
- **Never call `fetch` directly from a component.** The client is where trailing
  slashes, the response envelope and single-flight token refresh are handled.
  Bypassing it reintroduces bugs that have already been fixed once.

### `lib/data/` is for copy, not for records

Marketing text, FAQ entries, testimonials and service descriptions belong there.
Products, classes, programmes, prices and stock do not: those come from the
API.

**This rule was already written down and got broken anyway,** which is why it
carries its example. `ACADEMY_PROGRAMS` sat in `lib/data/academy.ts` and the
public academy page rendered *that* instead of `/academy/programs/`. A staff
member could create a programme in the back office, see it saved, see it
listed in the admin, and no customer would ever see it.

The test is not a unit test. Ask of anything in `lib/data/`: **can somebody
change this in the back office?** If yes, it is a record and it belongs behind
the API.

`lib/data/catalog.ts` is an open exception: `/academy/programs` (from
DESIGN) still renders programmes, prices and ratings from it rather than from
`/academy/programs/`.

### Styling

Tailwind v4 through `@import "tailwindcss"`; there is no `tailwind.config`.
Design tokens are CSS variables in `app/globals.css` exposed through
`@theme inline` (`primary`, `primary-dark`, `secondary`, `accent`, `mist`,
`edge`, `ink`, `cream`, `earth`, `wheat`; values in the README). Compose class
names with `cn()` so conflicting utilities merge predictably. Fonts are
Playfair Display (headings, `--font-playfair`) and Inter (body,
`--font-inter`), wired in the root layout.

### Money

Always `formatPrice()`. Amounts arrive as decimal strings and must never be
summed as floats.

## Tests

`tests/` holds Vitest specs (`npm test`).

`e2e/` holds Playwright specs (`npm run test:e2e`), which drive a real browser
(Chromium and WebKit) against a real API with nothing mocked. That is
deliberate: every expensive bug here has been the two sides disagreeing about
a contract, and a mock agrees with whatever you tell it to. `e2e/staging/` is
excluded from that run and is driven by `npm run test:e2e:staging` against the
deployed staging site.
