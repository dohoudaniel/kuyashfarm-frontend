# Wholesale and distributor upgrades

How a retail customer becomes a wholesale or distributor buyer, and where the
decision is made.

> Checked against the code on 2026-12-26. The design prototype stored
> applications, CAC numbers and bank details in `localStorage` and wrote the
> reviewer's approval into the reviewer's own browser, so it never reached the
> applicant. None of that code exists. Applications now live in the backend's
> `applications` app.

## Principles

- **One account.** Everyone signs in the same way. Wholesale is an upgrade to
  an existing account, not a separate login or a separate shop.
- **Retail by default.** Every account starts as `RETAIL`.
- **Same catalogue.** Wholesale and distributor buyers use the same product
  pages; their discount comes from bulk price tiers on those products.

## Two separate fields

| Field | Values | Governs |
|---|---|---|
| `role` | `CUSTOMER`, `STAFF`, `ADMIN` | back-office access |
| `account_type` | `RETAIL`, `WHOLESALE_PENDING`, `WHOLESALE_VERIFIED`, `DISTRIBUTOR_PENDING`, `DISTRIBUTOR_VERIFIED` | pricing |

They are kept apart on purpose: a wholesaler gets a discount and no admin
rights; a member of staff gets admin rights and no discount. Both are on the
user's row and returned by `GET /auth/me/`.

## The state machine

```
RETAIL
  │  submit an application (signed in)
  ▼
WHOLESALE_PENDING / DISTRIBUTOR_PENDING          ← still pays retail
  │
  ├── staff approve  → WHOLESALE_VERIFIED / DISTRIBUTOR_VERIFIED
  └── staff reject   → RETAIL  (may apply again)
```

An application moves `PENDING` → `UNDER_REVIEW` (when a reviewer claims it) →
`APPROVED` or `REJECTED`. A customer cannot have two open applications of the
same type, and an already verified account cannot apply again.

**Pending accounts pay retail.** Only `*_VERIFIED` accounts reach bulk tiers.
This is enforced in the backend's `catalog.services.audience_for` /
`price_for`, not in the UI.

## Applying

Screens: `/become-wholesaler` and `/become-distributor`, both rendering
`apps/site/components/applications/ApplicationForm.tsx` with a different
`applicationType`.

| Call | Purpose |
|---|---|
| `GET /states/`, `GET /tiers/` | public reference data for the form |
| `POST /applications/` | submit; requires sign-in |
| `POST /applications/{id}/documents/` | upload a supporting document; requires sign-in |
| `GET /applications/mine/` | the applicant's own applications |

(Paths relative to `/api/v1`; client in `packages/api/applications.ts`.)

**Sign-in is required** because approval writes `account_type` to a user row;
an anonymous application would have nobody to approve. A signed-out visitor
sees a prompt to sign in, with a link that brings them back to the form.

Other rules:

- **No bank details on the form.** Settlement accounts are collected only
  after approval (see below).
- **Distributors choose states, not a tier.** The server assigns the tier from
  the number of states. The form shows a projected tier, labelled as an
  estimate, and never sends it. Wholesale applications have no tier.
- **Documents upload after the application exists**, so a rejected file never
  discards a completed form. PDF, JPEG, PNG or WebP, checked by content rather
  than by the declared type, up to 10 MB each and 10 per application, and only
  while the application is still open. They are stored in private storage and
  are never served from a public URL; API responses list only their type and
  original filename.
- `cac_number` and `tax_id` are accepted but write-only: encrypted at rest and
  absent from every response.

Submitting sets the account to the matching `*_PENDING` type.

## Distributor tiers

Tiers are rows in the database (seeded by
`applications/migrations/0002_seed_states_and_tiers.py`), so the business can
change them without a deploy. As seeded:

| Tier | States covered |
|---|---|
| Tier 1, Local distributor | 1–2 |
| Tier 2, Regional distributor | 3–5 |
| Tier 3, National distributor | 6 or more |

The tier is computed on submission and again on approval.

## Review

Screen: `/applications` in the admin app (`packages/backoffice/applications/ApplicationsClient.tsx`),
filterable by status. Django Admin is off in production, so this is the only
place an application can be decided.

Reading and claiming need the `applications.review` ability, which staff hold;
approving and rejecting need `applications.decide`, which only administrators do
(`core/rbac.py`). Both need two-factor sign-in:

| Endpoint | Effect |
|---|---|
| `GET /staff/applications/` | the queue, with internal notes and reviewer |
| `GET /staff/applications/{id}/` | one application |
| `POST /staff/applications/{id}/claim/` | `PENDING` → `UNDER_REVIEW`, recording the reviewer |
| `POST /staff/applications/{id}/approve/` | body `{notes}` (optional, internal); sets the applicant's `account_type` to `*_VERIFIED` |
| `POST /staff/applications/{id}/reject/` | body `{reason}` (required); returns a pending applicant to `RETAIL`, or to the other type's `*_PENDING` if they still have an application of that type open |

Approve and reject lock the application row and refuse one that has already
been decided, so two reviewers acting at once cannot both succeed. Both write
an audit log entry and email the applicant.

The rejection reason is stored in `review_notes`, so it is not internal. The
screen asks for it once, says the applicant will be emailed it, and shows it
on the row as "Reason sent to the applicant". Only an approval note is labelled
"Internal". The request bodies come from the generated schema types
(`RejectRequest`, `ReviewRequest` in `packages/api/admin.ts`), so `tsc` catches
drift from the API.

Approval writes to the **applicant's** row, not the reviewer's. Because
`/auth/me/` reads the database rather than a token claim, the applicant sees
the change on their next request from any device without signing in again.

## What the applicant sees

The profile's Applications tab (`apps/site/app/profile/ProfileClient.tsx`) lists
`GET /applications/mine/`: status, type, tier, number of states, and dates.

On rejection it shows `decision_reason`, the reason the reviewer wrote for
them (and that was emailed to them), with a link to start a new application.
`decision_reason` is empty for any other status.

The reviewer's notes are never in this response. On the model, `review_notes`
holds the rejection reason on one path and private notes to colleagues on the
other, so the backend uses two serializers: `ApplicationSerializer` for
applicants (exposes only `decision_reason`) and `StaffApplicationSerializer`
for staff (adds `review_notes` and the reviewer's email). Separate classes
rather than one with a conditional field, so a refactor cannot quietly expose
the notes.

## After approval: business details

A verified account gets a Business tab on the profile
(`apps/site/components/account/BusinessDetailsSection.tsx`). It reads and writes
`/auth/me/business/` (business name, address, CAC number, tax ID) and
`/auth/me/business/bank-details/` (up to three settlement accounts). These
endpoints require a verified wholesale or distributor account
(`IsVerifiedBusiness`). CAC, tax and account numbers are encrypted at rest and
come back only as their last four characters.

## Pricing

One backend function decides a unit price:
`catalog.services.price_for(product, quantity, user)`. It walks the tiers the
caller is entitled to (wholesale, distributor, or both), lowest
`min_quantity` first, and takes the last one the quantity reaches. Anyone
without a verified account pays `base_price`.

The API never sends a price the client has to work out. A product's
`unit_price` is what that caller pays, so the same URL returns different
numbers to different people, and `POST /checkout/quote/` returns the order
total. The frontend renders these; it does not calculate.

## Tests

Backend, `tests/test_applications.py`: reference data and tier thresholds,
submission parking the account as pending, a pending applicant still paying
retail, encrypted fields never returned, review access control,
`TestInternalNotesStayInternal`, `TestApprovalReachesTheApplicant` (including
no re-login and immediate bulk prices), rejection returning the account to
retail, and `TestRejectionWithAnotherApplicationOpen`.

Frontend: `apps/site/tests/admin.test.tsx` ("applications") covers the review screen
with the API mocked; `apps/site/tests/application-review.test.tsx` mocks the HTTP
client instead and checks the bodies actually sent (`{notes}` to approve,
`{reason}` to reject) and the `submitted_at` date;
`apps/site/tests/business-details.test.tsx` covers the business details section.
