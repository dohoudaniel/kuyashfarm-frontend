# Project structure

Where things live, and the rules that decide where new code should go.

> Checked against the code on 2026-12-26. `apps/site/tests/docs-paths.test.ts`
> fails when a file named here has moved.

## Layout

An npm-workspaces monorepo (SA-1, spec 23): four Next.js apps and the packages
they share. An app never imports from another app, and a package never from an
app. Shared code is imported by name: `@kuyash/ui/Button`, `@kuyash/api/orders`.

```
apps/
├── site/                  # kuyashfarm.com. `@/` imports resolve here.
├── admin/                 # admin.kuyashfarm.com: every back-office screen
├── staff/  driver/        # suspended since 15 December 2026
packages/
├── api/                   # the API client, one module per domain, generated types
├── auth/                  # AuthContext, abilities, safe redirects, two-factor
├── backoffice/            # the back-office screens, menu, guard and parts
├── config/                # shared Next config: security headers, CSP, images
├── site-kit/              # parts of the site the back office previews: service and
│                          #   project pages, site photos, facts, validation, the cart
├── theme/                 # globals.css (design tokens) and tokens.ts (motion)
└── ui/                    # shared components, cx() and formatPrice()
```

The site:

```
apps/site/
├── app/                              # App Router. One directory per route.
│   ├── layout.tsx                    # Fonts, default metadata, providers, SiteChrome
│   ├── page.tsx                      # Home
│   ├── error.tsx  global-error.tsx  loading.tsx  not-found.tsx
│   ├── icon.png  apple-icon.png  manifest.ts  opengraph-image.tsx
│   ├── robots.ts  sitemap.ts         # robots.txt disallows all off production
│   ├── api/revalidate/               # The API tells it which pages to redraw
│   │
│   ├── about/  contact/  projects/  projects/[slug]/  services/[slug]/
│   ├── shop/                         # The shop; [category]/ and [category]/[product]/
│   ├── saved/  checkout/  checkout/confirm/
│   ├── orders/                       # History, [orderNumber]/ and its receipt/
│   ├── account/  profile/            # Profile, addresses, applications, bookings
│   ├── login/  register/  forgot-password/  reset-password/  verify-email/
│   ├── become-wholesaler/  become-distributor/
│   ├── academy/                      # programs/, classes/[slug]/, dashboard/,
│   │                                 #   registrations/[reference]/, and sections/
│   ├── blog/  blog/[slug]/  newsletter/
│   ├── admin/  driver/               # Mount packages/backoffice until the apps
│   │                                 #   take over. The API is the security boundary.
│   ├── accept-invitation/            # Staff invitation
│   ├── design-system/                # Every shared component on one page
│   └── privacy/  terms/  cookies/
│
├── components/                       # By area: shop, cart, story (home), layout, …
├── lib/                              # Site-only helpers
│   ├── api/blog.ts                   # Posts, with samples for an outage
│   ├── data/                         # Static copy only
│   ├── store/                        # zustand: saved products, basket drawer
│   ├── site.ts                       # SITE_URL and the indexing rule
│   ├── canonical.ts  share-card.ts  structured-data.ts   # For search and sharing
│   ├── forget-visitor.ts             # What signing out clears
│   └── recently-viewed.ts            # The recently viewed strip (localStorage)
│
├── tests/                            # Vitest specs, for the packages too (npm test)
├── e2e/                              # Playwright specs (real browser, real API)
├── scripts/                          # Bundle secret check, env check, slow 3G timing
├── public/images/                    # stock/ (self-hosted, see MANIFEST.json), …
└── next.config.ts                    # Redirects, headers, images
```

Some files carry decisions rather than code, and are worth reading before
changing anything near them:

| File | Decision it encodes |
|---|---|
| `packages/config/next.ts` | Why the CSP allows inline script, why `upgrade-insecure-requests` is conditional, why there is no Unsplash pattern. Getting the CSP wrong breaks the site silently. |
| `apps/site/lib/site.ts` | Only a build for `https://kuyashfarm.com` is indexable; everything else fails safe to noindex |
| `packages/api/client.ts` | No production fallback for the API URL; `fetchPublic` degrades instead of failing |
| `apps/site/components/layout/SiteChrome.tsx` | Why the header lives in the layout and not in pages |
| `packages/backoffice/AdminGuard.tsx` | Why it is explicitly *not* the security boundary |

## Rules

### The visual layer follows the design system; the data layer the API contract

Markup, tokens and components follow `product-docs/09_DESIGN_SYSTEM_SPEC.md` and
`packages/ui/`. Anything that talks to the backend follows the generated types in
`packages/api/schema.d.ts`. No localStorage cart, mock admin, fake checkout or
hardcoded products: `apps/site/tests/no-fake-flows.test.ts` enforces it.
`CLAUDE.md` has the full list.

### Server Components by default

A route is a Server Component unless it needs state, effects or event handlers.
When it does, split it: `page.tsx` stays on the server and owns `metadata` and
data fetching; a sibling `*Client.tsx` carries `"use client"` and the
interactivity. `apps/site/app/academy/classes/[slug]/` is the reference example.

### Keep the route boundaries

Many routes carry sibling `loading.tsx` and `error.tsx`. They are easy to lose
when moving a route around, and losing them turns a slow request into a blank
screen and a failed one into a crash.

### All network access goes through `packages/api/`

| Module | Covers |
|---|---|
| `client.ts` | `apiClient` singleton, `fetchPublic()`, `apiReachable()`, `ApiError`, `NetworkError` |
| `auth.ts` | sign-in, registration, verification, reset, profile, addresses |
| `catalogue.ts` | categories and products |
| `cart.ts` | cart, quote, checkout |
| `orders.ts` | orders, payments |
| `wishlist.ts` | saved items |
| `applications.ts` | wholesale and distributor applications |
| `business.ts` | business profile and settlement accounts of approved accounts |
| `academy.ts` | programmes, classes, instructors, bookings |
| `showcase.ts`, `delivery.ts`, `blog-content.ts` | service and project pages, delivery rates, a post's checked blocks |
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

### `apps/site/lib/data/` is for copy, not for records

Marketing text, FAQ entries, testimonials and service descriptions belong there.
Products, classes, programmes, prices and stock do not: those come from the
API.

**This rule was already written down and got broken anyway,** which is why it
carries its example. `ACADEMY_PROGRAMS` sat in `apps/site/lib/data/academy.ts` and the
public academy page rendered *that* instead of `/academy/programs/`. A staff
member could create a programme in the back office, see it saved, see it
listed in the admin, and no customer would ever see it.

The test is not a unit test. Ask of anything in `lib/data/`: **can somebody
change this in the back office?** If yes, it is a record and it belongs behind
the API.

### Styling

Tailwind v4 through `@import "tailwindcss"`; there is no `tailwind.config`.
Design tokens are CSS variables in `packages/theme/globals.css` exposed through
`@theme inline` (`primary`, `primary-dark`, `secondary`, `accent`, `mist`,
`edge`, `ink`, `cream`, `earth`, `wheat`; values in the README). Compose class
names with `cx()` so conflicting utilities merge predictably. Fonts are
Playfair Display (headings, `--font-playfair`) and Inter (body,
`--font-inter`), wired in the root layout.

### Money

Always `formatPrice()`. Amounts arrive as decimal strings and must never be
summed as floats.

## Tests

`apps/site/tests/` holds Vitest specs (`npm test`).

`apps/site/e2e/` holds Playwright specs (`npm run test:e2e`), which drive a real browser
(Chromium and WebKit) against a real API with nothing mocked. That is
deliberate: every expensive bug here has been the two sides disagreeing about
a contract, and a mock agrees with whatever you tell it to. `apps/site/e2e/staging/` is
excluded from that run and is driven by `npm run test:e2e:staging` against the
deployed staging site.
