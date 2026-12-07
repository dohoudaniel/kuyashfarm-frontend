# Back office

Where staff do the work, who can get in, and what protects it.

> Checked against the code on 2026-12-07. The design prototype this app grew
> from had a frontend-only admin panel that ran on `localStorage`, a
> `SUPER_ADMIN` role, and a page that granted admin rights to anyone who
> visited it. None of that exists here; `tests/no-fake-flows.test.ts` fails if
> the mock admin (`lib/features/*`) or `SUPER_ADMIN` comes back.

## Where it lives

The back office is a set of React screens under `app/admin/`. Every screen
talks to the Django API through `lib/api/admin.ts`; nothing is computed or
stored in the browser.

Django Admin is off in production (`ENABLE_DJANGO_ADMIN` defaults to `DEBUG`
in `config/settings/base.py` and to `False` in `prod.py`). So these screens are
the only place the business can be run from: anything they cannot do, nobody
can do in production.

| Route | Screen | Main endpoints | Who |
|---|---|---|---|
| `/admin` | Overview | `GET /staff/analytics/`, `POST /staff/analytics/refresh/` | staff |
| `/admin/analytics` | Analytics | `GET /staff/analytics/platform/` | staff |
| `/admin/orders` | Orders: status changes, shipments, refunds | `/staff/orders/`, `/{n}/status/`, `/{n}/shipment/`, `/{n}/refund/` | staff; refunds admin only |
| `/admin/products` | Products, photos, bulk tiers | `/staff/catalogue/products/`, `/staff/products/{slug}/images/`, `/staff/catalogue/products/{slug}/tiers/` | staff; prices and tiers admin only |
| `/admin/inventory` | Restock, adjust, stock ledger | `/staff/inventory/`, `/{slug}/restock/`, `/{slug}/adjust/`, `/{slug}/ledger-check/`, `/staff/ledger/` | staff |
| `/admin/delivery` | Drivers and delivery runs | `/staff/drivers/`, `/staff/delivery-runs/` and its `stops/`, `route/`, `start/` | staff |
| `/admin/applications` | Wholesale and distributor applications | `/staff/applications/`, `/{id}/claim/`, `/approve/`, `/reject/` | staff |
| `/admin/academy` | Registrations, classes, programmes, instructors | `/staff/academy/registrations/`, `/staff/academy/manage/classes/`, `/staff/academy/programs/`, `/staff/academy/instructors/` | staff |
| `/admin/blog` | Blog posts | `/staff/blog/` | staff |
| `/admin/subscribers` | Newsletter list | `GET /staff/newsletter/` | staff |
| `/admin/users` | Customer and staff accounts | `/staff/users/`, `/summary/`, `/{id}/`; `/{id}/role/`, `/deactivate/`, `/reactivate/` | staff read; changes admin only |
| `/admin/staff` | Staff invitations | `/staff/invitations/` | admin only |
| `/admin/settings` | Store settings, categories, shipping and tax rules | `/staff/settings/`, `/staff/shipping-rules/`, `/staff/tax-rules/`, `/staff/catalogue/categories/` | staff read; changes admin only |
| `/admin/system` | Health, email diagnostics, payment reconciliation | `/staff/health/`, `/staff/diagnostics/email/`, `/staff/payments/reconciliation/` | admin only |

Paths are relative to the API base (`/api/v1`). "Admin only" means the API
refuses the request with 403 for a `STAFF` account. `AdminShell` hides the
Staff, Settings and System links from staff for the same reason, and the money
screens hide edit controls they would be refused (`tests/admin-money-controls.test.tsx`).

The notification bell in the back-office header (`NotificationBell`) is where
low-stock, new-application and failed-delivery alerts surface.

Drivers do not use the back office. Their screen is `/driver`
(`app/driver/DriverClient.tsx`), which calls `GET /delivery/my-runs/` and
`POST /delivery/stops/{id}/delivered/` or `/failed/`. Those endpoints require
an active driver profile (`core.permissions.IsDriver`) and only return the
caller's own runs. A driver gets no back-office account because the phone on
a delivery round can end up in anyone's hands.

## Roles and permissions

Roles come from the API. `GET /auth/me/` returns `role` (`CUSTOMER`, `STAFF`
or `ADMIN`) and `is_back_office`; `AuthContext` exposes the latter as
`isBackOffice`.

The server decides every permission, in `core/permissions.py`:

- `IsStaff`: role `STAFF` or `ADMIN`, active, and (see below) a confirmed
  second factor.
- `IsAdmin`: role `ADMIN` plus the same checks. Used for refunds,
  reconciliation, invitations, role changes, account deactivation, health and
  email diagnostics.
- `StaffReadsAdminWrites`: staff may read, only an admin may write. Used for
  store settings, shipping rules, tax rules and bulk price tiers. A product's
  `base_price` can only be set or changed by an admin. The reason: a phished
  staff password should not be able to set VAT to zero or a product to ₦1.

Role is read from the user's database row on every request. Nothing in the
browser, and no email address, grants anything. `account_type` (retail,
wholesale, distributor) is a separate field about pricing and grants no
back-office access.

### `AdminGuard` is not the security boundary

`app/admin/AdminGuard.tsx` wraps every back-office page (`app/admin/layout.tsx`).
It exists so the page behaves sensibly, not to protect data:

- while `/auth/me/` is loading it shows a spinner, so a refresh does not
  bounce a signed-in admin to the login page;
- a signed-out visitor is sent to `/login?next=/admin`;
- a signed-in customer is told plainly that the area is for staff, rather than
  silently redirected;
- staff go on to the two-factor gate.

Anyone can change what a client component decides. What protects the data is
that every `/staff/*` endpoint checks the caller server-side.
`tests/admin.test.tsx` covers the guard; `e2e/back-office.spec.ts` covers the
same paths against a real API.

### Two-factor sign-in is required

Every `STAFF` and `ADMIN` account must have a confirmed authenticator-app
second factor. The API enforces it: `IsStaff` and `IsAdmin` refuse a
back-office account without one, with error code
`two_factor_enrolment_required`. `STAFF_TWO_FACTOR_REQUIRED` defaults to on,
and production settings refuse to start if it is turned off. The reason is that
a back-office account can see every customer's name, address and orders, so a
phished password alone should not be enough.

On the frontend, `AdminGuard` reads `GET /auth/2fa/`. If two-factor is
required and not yet on, it shows the set-up (`TwoFactorSection`) instead of
the back office, and a "Continue" button once it is on, so the recovery codes
stay on screen until the person has copied them. If the status cannot be read,
the back office is shown and the API remains the gate. Covered by
`tests/admin-two-factor-gate.test.tsx`.

## Getting access

**The first account** is created on the server with
`python manage.py createsuperuser` (run from the backend's virtualenv). A
superuser is created with role `ADMIN`.

**Everyone after that is invited.** An admin sends an invitation from
`/admin/staff` (`POST /staff/invitations/` with an email and a role). The
recipient follows the emailed link to `/accept-invitation`, which calls
`POST /auth/invitations/accept/` and sets their own password. Nobody learns a
colleague's password, the token is never returned by the invitation list
(only the email carries it), and invitations expire. An admin can revoke an
unused invitation (`DELETE /staff/invitations/{id}/`).

**Changing a role** is done from `/admin/users` (`POST /staff/users/{id}/role/`,
admin only). It only moves an existing back-office member between `STAFF`,
`ADMIN` and `CUSTOMER`; a customer cannot be promoted this way, because
invitation is what proves the person controls the address. You cannot change
your own role, and the last administrator cannot be removed. Losing a role
signs that account out everywhere. Covered by `tests/staff-user-actions.test.tsx`.

## Reviewing applications

See `WHOLESALE_UPGRADE_SYSTEM.md` for the whole flow. The points that matter
for reviewers:

- Approving sets `account_type` on the applicant's own user row, so they see
  the change on their next `/auth/me/` from any device.
- Approve and reject take a row lock and refuse an application that has
  already been decided, so two reviewers cannot both act on it.
- A rejection requires a reason (`{reason}`). It is emailed to the applicant
  and shown on their profile with a link to apply again. There is no internal
  note on a rejection: the screen asks once, warns that the applicant will
  read it, and afterwards labels it "Reason sent to the applicant".
- An approval note (`{notes}`) is internal. Applicants receive
  `decision_reason`, which is filled only on rejection.
- Each row shows the date the application was submitted (`submitted_at`).

## Analytics

Every figure on the Overview comes from `GET /staff/analytics/`, computed from
orders in Postgres and cached server-side; the response says how old it is,
and the refresh button calls `POST /staff/analytics/refresh/`. The definitions
the backend pins in `tests/test_analytics.py`:

- revenue counts paid orders only, with refunds subtracted;
- cancelled orders are not counted;
- items sold counts lines on paid orders only.

Money arrives as decimal strings and is rendered without arithmetic in the
browser.

## Tests

Frontend: `tests/admin.test.tsx`, `tests/admin-screens.test.tsx`,
`tests/admin-two-factor-gate.test.tsx`, `tests/admin-money-controls.test.tsx`,
`tests/staff-user-actions.test.tsx`, `tests/admin-ledger.test.tsx`,
`tests/admin-shipment.test.tsx`, `tests/admin-system.test.tsx`,
`tests/admin-analytics.test.tsx`, `tests/admin-academy-ops.test.tsx`,
`tests/product-form.test.tsx`, `tests/application-review.test.tsx` (the
review bodies actually sent). Browser: `e2e/back-office.spec.ts` (guard,
admin screens, and a delivery from packed to doorstep, including that a driver
cannot reach dispatch).

## Operational procedures

Day-to-day runbook material lives in the backend:
[`kuyashfarm-backend/docs/RUNBOOK.md`](../../kuyashfarm-backend/docs/RUNBOOK.md).
Standing the system up in the first place is
[`kuyashfarm-backend/RUNBOOK.md`](../../kuyashfarm-backend/RUNBOOK.md).
