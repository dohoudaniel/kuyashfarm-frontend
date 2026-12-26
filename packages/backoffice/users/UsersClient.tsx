"use client";

/**
 * The user directory.
 *
 * There was no way to see this at all: the back office could review
 * applications and fulfil orders, but "how many verified wholesalers are
 * there" or "which account is this order from" meant a database shell.
 *
 * **Read-only for staff, and the omission is deliberate.** There is no control
 * here to grant a role or set an account type, because neither belongs to
 * this screen. (Administrators get three audited actions on the detail
 * dialog, F1: deactivate, reactivate, remove a lost second factor, and moving someone *already* in the
 * back office between staff, administrator and no access.)
 *
 *  * `role` is granted by invitation, and only an administrator can issue one.
 *    That flow exists so back-office privilege has a single audited door with
 *    an email round-trip proving the recipient controls the address. A
 *    dropdown here would be a second door that skips the proof.
 *  * `account_type` is computed on approval, from the states an application
 *    covers. Set by hand it would produce a verified distributor with no
 *    application, no tier and no record of who decided — and the pricing
 *    engine would honour it, having no way to tell.
 *
 * Both are real operations. Both belong on the screens where their evidence
 * lives, and this page links to them.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { BadgeCheck, RefreshCw, Search, ShieldAlert, X } from "lucide-react";

import { ApiError } from "@kuyash/api/client";
import {
  changeUserRole,
  deactivateUser,
  getStaffUser,
  reactivateUser,
  removeUserTwoFactor,
  getUserSummary,
  listStaffUsers,
  type StaffUser,
  type StaffUserDetail,
  type UserSummary,
} from "@kuyash/api/admin";
import { AdminTable } from "../parts/AdminTable";
import { DataScreen } from "../parts/DataScreen";
import { Avatar } from "@kuyash/ui/Avatar";
import { Button } from "@kuyash/ui/Button";
import { ConfirmDialog } from "@kuyash/ui/ConfirmDialog";
import { IconButton } from "@kuyash/ui/IconButton";
import { useModal } from "@kuyash/ui/useModal";
import { Field, Input, Select } from "@kuyash/ui/Field";
import { Price } from "@kuyash/ui/Price";
import { StatusPill } from "@kuyash/ui/StatusPill";
import { PILL_CLASSES, TONE_CLASSES, type Tone } from "@kuyash/ui/tones";
import { useAuth } from "@kuyash/auth/AuthContext";
import { holds } from "@kuyash/auth/abilities";
import type { RegistrationStatus } from "@kuyash/api/academy";
import type { ApplicationStatus } from "@kuyash/api/applications";
import type { Role } from "@kuyash/api/types";
import { cn } from "@kuyash/ui/utils";
import { useBackofficeRouting } from "../routing";
import { useSearchLoad } from "../parts/useSearchLoad";

/**
 * What each account type is called, and what it means.
 *
 * The enum value is a database fact; this is the product. "WHOLESALE_PENDING"
 * in a table cell tells a member of staff nothing about whether that person
 * gets a discount today — which is the only thing the column is for.
 */
const ACCOUNT_TYPE: Record<string, { label: string; tone: Tone }> = {
  RETAIL: { label: "Retail", tone: "neutral" },
  WHOLESALE_PENDING: { label: "Wholesale · pending", tone: "warning" },
  WHOLESALE_VERIFIED: { label: "Wholesale", tone: "success" },
  DISTRIBUTOR_PENDING: { label: "Distributor · pending", tone: "warning" },
  DISTRIBUTOR_VERIFIED: { label: "Distributor", tone: "success" },
};

const ROLE: Record<string, { label: string; tone: Tone }> = {
  CUSTOMER: { label: "Customer", tone: "neutral" },
  STAFF: { label: "Staff", tone: "info" },
  ADMIN: { label: "Administrator", tone: "info" },
};

/** A pill in one of the five status tones (`packages/ui/tones.ts`). */
function Pill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <span className={cn(PILL_CLASSES, TONE_CLASSES[tone])}>{children}</span>;
}

function Chip({ map, value }: { map: typeof ROLE; value: string }) {
  const entry = map[value] ?? { label: value, tone: "neutral" as const };
  return <Pill tone={entry.tone}>{entry.label}</Pill>;
}

export default function UsersClient() {
  const { user: me } = useAuth();
  // The analytics page links here with `?search=<email>` from Top customers.
  const initialSearch = useSearchParams().get("search") ?? "";

  const [rows, setRows] = useState<StaffUser[]>([]);
  const [count, setCount] = useState(0);
  const [summary, setSummary] = useState<UserSummary | null>(null);
  const [selected, setSelected] = useState<StaffUserDetail | null>(null);

  const [search, setSearch] = useState(initialSearch);
  const [role, setRole] = useState("");
  const [accountType, setAccountType] = useState("");
  const [verified, setVerified] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // The list arrives a page at a time (P8-F-5): "Show more" appends the next
  // one, so "N of M shown" counts up to everyone. A new search or filter, a
  // refresh and a change to one account start again from the first page.
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  /** Only the newest request's answer counts (A4 FE-30). */
  const newest = useRef(0);
  const load = useCallback(async (pageNumber = 1) => {
    const more = pageNumber > 1;
    const mine = (newest.current += 1);
    setLoading(!more);
    setLoadingMore(more);
    try {
      const result = await listStaffUsers({
        search: search.trim() || undefined,
        role: role || undefined,
        account_type: accountType || undefined,
        // `""` means "no filter"; `"false"` means "show me the unverified".
        // Passing a boolean rather than the string keeps the query readable.
        is_email_verified: verified === "" ? undefined : verified === "true",
        page: pageNumber,
      });
      if (mine !== newest.current) return;
      setRows((shown) => (more ? [...shown, ...result.results] : result.results));
      setCount(result.count);
      setHasMore(Boolean(result.next));
      setPage(pageNumber);
      setError("");
    } catch (caught) {
      if (mine !== newest.current) return;
      setError(caught instanceof ApiError ? caught.message : "Could not load users.");
    } finally {
      if (mine === newest.current) (more ? setLoadingMore : setLoading)(false);
    }
  }, [search, role, accountType, verified]);

  // At once when the screen opens; a search waits for typing to stop.
  useSearchLoad(load);

  useEffect(() => {
    getUserSummary().then(setSummary, () => setSummary(null));
  }, []);

  async function open(user: StaffUser) {
    try {
      setSelected(await getStaffUser(user.id));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not open that account.");
    }
  }

  return (
    <DataScreen
      title="Users"
      description={
        // An administrator has actions here (deactivate, reactivate, roles), so
        // the page is read-only only for staff (P8-F-12).
        me && holds(me, "users.manage")
          ? "Everyone with an account. Open one to see it in full, or to deactivate or reactivate it."
          : "Everyone with an account. Read-only — see below on why."
      }
      loading={loading}
      error={error}
      empty={rows.length === 0}
      emptyMessage="No accounts match that."
      toolbar={
        <>
          <div className="w-72 max-w-full">
            <Input
              type="search"
              icon={Search}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search: Adaeze, adaeze@gmail.com or 08039876543"
              aria-label="Search users"
              className="text-small"
            />
          </div>
          <div className="min-w-36">
            <Select
              value={role}
              onChange={(event) => setRole(event.target.value)}
              aria-label="Filter by role"
              className="text-small"
            >
              <option value="">Any role</option>
              <option value="CUSTOMER">Customer</option>
              <option value="STAFF">Staff</option>
              <option value="ADMIN">Administrator</option>
            </Select>
          </div>
          <div className="min-w-44">
            <Select
              value={accountType}
              onChange={(event) => setAccountType(event.target.value)}
              aria-label="Filter by account type"
              className="text-small"
            >
              <option value="">Any account type</option>
              <option value="RETAIL">Retail</option>
              <option value="WHOLESALE_PENDING">Wholesale · pending</option>
              <option value="WHOLESALE_VERIFIED">Wholesale · verified</option>
              <option value="DISTRIBUTOR_PENDING">Distributor · pending</option>
              <option value="DISTRIBUTOR_VERIFIED">Distributor · verified</option>
            </Select>
          </div>
          <div className="min-w-40">
            <Select
              value={verified}
              onChange={(event) => setVerified(event.target.value)}
              aria-label="Filter by verification"
              className="text-small"
            >
              <option value="">Verified or not</option>
              <option value="true">Verified</option>
              <option value="false">Not verified</option>
            </Select>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void load()}>
            <RefreshCw aria-hidden className="h-4 w-4" /> Refresh
          </Button>
        </>
      }
    >
      {/* Counts from one server-side query rather than one per chip. */}
      {summary && (
        <div className="mb-4 flex flex-wrap gap-2 text-small">
          <Count label="All" value={summary.total} active={!role && !accountType} onClick={() => { setRole(""); setAccountType(""); }} />
          <Count label="Customers" value={summary.role_customer} active={role === "CUSTOMER"} onClick={() => { setRole("CUSTOMER"); setAccountType(""); }} />
          <Count label="Staff" value={summary.role_staff} active={role === "STAFF"} onClick={() => { setRole("STAFF"); setAccountType(""); }} />
          <Count label="Administrators" value={summary.role_admin} active={role === "ADMIN"} onClick={() => { setRole("ADMIN"); setAccountType(""); }} />
          <span className="w-px bg-border" aria-hidden />
          <Count label="Retail" value={summary.type_retail} active={accountType === "RETAIL"} onClick={() => { setAccountType("RETAIL"); setRole(""); }} />
          <Count label="Wholesale" value={summary.type_wholesale_verified} active={accountType === "WHOLESALE_VERIFIED"} onClick={() => { setAccountType("WHOLESALE_VERIFIED"); setRole(""); }} />
          <Count label="Distributor" value={summary.type_distributor_verified} active={accountType === "DISTRIBUTOR_VERIFIED"} onClick={() => { setAccountType("DISTRIBUTOR_VERIFIED"); setRole(""); }} />
        </div>
      )}

      <AdminTable
        label="Users"
        rows={rows}
        rowKey={(user) => user.id}
        onRowClick={(user) => void open(user)}
        columns={[
          {
            key: "person",
            header: "Person",
            cell: (user) => (
              <div className="flex min-w-0 items-center gap-3 text-left">
                <Avatar src={user.avatar} name={user.full_name} email={user.email} size={32} />
                <div className="min-w-0">
                  <p className="truncate font-medium text-ink">
                    {/* The row opens on a click; this button is the way in
                        from the keyboard (BO-8). It stops the click so the
                        row does not open the user a second time. */}
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        void open(user);
                      }}
                      className="inline-flex min-h-11 items-center rounded-input text-left hover:text-action hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action"
                    >
                      {user.full_name || user.email}
                    </button>
                    {!user.is_active && (
                      <span className="ml-2">
                        <Pill tone="neutral">Deactivated</Pill>
                      </span>
                    )}
                  </p>
                  <p className="flex items-center gap-1 truncate text-caption text-body">
                    {user.email}
                    {user.is_email_verified ? (
                      <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-tone-success" aria-label="Verified" />
                    ) : (
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-tone-warning" aria-label="Not verified" />
                    )}
                  </p>
                </div>
              </div>
            ),
          },
          { key: "role", header: "Role", cell: (user) => <Chip map={ROLE} value={user.role} /> },
          {
            key: "type",
            header: "Account type",
            cell: (user) => <Chip map={ACCOUNT_TYPE} value={user.account_type} />,
          },
          { key: "orders", header: "Orders", className: "text-body", cell: (user) => user.order_count },
          {
            // Money is a decimal string from the API and is never turned into
            // a Number — Price takes the string as it came.
            key: "spent",
            header: "Spent",
            cell: (user) => <Price amount={user.total_spent} size="sm" />,
          },
          {
            key: "joined",
            header: "Joined",
            className: "text-caption text-body",
            cell: (user) =>
              new Date(user.date_joined).toLocaleDateString("en-NG", {
                day: "numeric",
                month: "short",
                year: "numeric",
              }),
          },
        ]}
      />

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <p className="text-caption text-body" aria-live="polite">
          {rows.length} of {count} shown.
        </p>
        {hasMore && (
          <Button variant="secondary" size="sm" disabled={loadingMore} onClick={() => void load(page + 1)}>
            {loadingMore ? "Loading…" : "Show more"}
          </Button>
        )}
      </div>

      {selected && (
        <Detail
          user={selected}
          onClose={() => setSelected(null)}
          onChanged={(changed) => {
            setSelected(changed);
            void load();
          }}
        />
      )}
    </DataScreen>
  );
}

function Count({
  label,
  value,
  active,
  onClick,
}: {
  label: string;
  value: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 rounded-pill border px-4 font-medium transition-colors duration-200",
        active
          ? "border-action bg-action text-white"
          : "border-border bg-white text-ink hover:bg-canvas",
      )}
      aria-pressed={active}
    >
      {label} <span className={active ? "text-white" : "text-body"}>{value}</span>
    </button>
  );
}

/**
 * One account, with what is attached to it.
 *
 * A dialog rather than a route: this is a lookup during another task — reading
 * an order, reviewing an application — and navigating away loses the filters
 * that got you here.
 */
function Detail({
  user,
  onClose,
  onChanged,
}: {
  user: StaffUserDetail;
  onClose: () => void;
  onChanged: (user: StaffUserDetail) => void;
}) {
  const routing = useBackofficeRouting();
  const panel = useRef<HTMLDivElement>(null);
  useModal(panel, onClose);
  return (
    <div
      ref={panel}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-detail-title"
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-card bg-white p-6 shadow-dropdown"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <Avatar src={user.avatar} name={user.full_name} email={user.email} size={48} />
            <div className="min-w-0">
              <h2 id="user-detail-title" className="truncate text-h4 font-semibold text-ink">
                {user.full_name || user.email}
              </h2>
              <p className="truncate text-small text-body">{user.email}</p>
            </div>
          </div>
          <IconButton icon={X} label="Close" size="md" onClick={onClose} className="rounded-pill" />
        </div>

        <div className="mb-5 flex flex-wrap gap-2">
          <Chip map={ROLE} value={user.role} />
          <Chip map={ACCOUNT_TYPE} value={user.account_type} />
          {!user.is_email_verified && (
            <Pill tone="warning">Email not verified</Pill>
          )}
          {!user.is_active && (
            <Pill tone="danger">Deactivated</Pill>
          )}
        </div>

        <dl className="grid grid-cols-2 gap-3 rounded-input bg-canvas p-4 text-small">
          <div>
            <dt className="text-caption text-body">Phone</dt>
            <dd className="text-ink">{user.phone || "—"}</dd>
          </div>
          <div>
            <dt className="text-caption text-body">Joined</dt>
            <dd className="text-ink">
              {new Date(user.date_joined).toLocaleDateString("en-NG", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </dd>
          </div>
          <div>
            <dt className="text-caption text-body">Paid orders</dt>
            <dd className="text-ink">{user.order_count}</dd>
          </div>
          <div>
            <dt className="text-caption text-body">Total spent</dt>
            <dd><Price amount={user.total_spent} size="sm" /></dd>
          </div>
        </dl>

        <Section title="Applications" href="/applications">
          {user.applications.length === 0 ? (
            <Empty>No applications.</Empty>
          ) : (
            user.applications.map((application) => (
              <Row
                key={application.id}
                title={application.business_name}
                subtitle={application.application_type === "DISTRIBUTOR" ? "Distributor" : "Wholesale"}
                status={<StatusPill kind="application" status={application.status as ApplicationStatus} />}
              />
            ))
          )}
        </Section>

        <Section title="Academy bookings" href="/academy">
          {user.academy_registrations.length === 0 ? (
            <Empty>No bookings.</Empty>
          ) : (
            user.academy_registrations.map((registration) => (
              <Row
                key={registration.id}
                title={<span className="font-code">{registration.reference}</span>}
                subtitle={new Date(registration.registered_at).toLocaleDateString("en-NG")}
                status={<StatusPill kind="registration" status={registration.status as RegistrationStatus} />}
              />
            ))
          )}
        </Section>

        {/* Said out loud rather than left as an absence. Somebody looking for
            a "make this account wholesale" button should find out here why
            there isn't one, not conclude the screen is unfinished. */}
        <p className="mt-5 rounded-input bg-canvas p-3 text-small text-body">
          Roles are granted by <Link href={routing.href("/staff")} className="font-semibold text-action hover:underline">invitation</Link>,
          and account types are set when an{" "}
          <Link href={routing.href("/applications")} className="font-semibold text-action hover:underline">application</Link>{" "}
          is approved — so that each change keeps the evidence behind it.{" "}
          {user.role === "CUSTOMER"
            ? "Neither can be changed from here."
            : "An administrator can move a back-office member between roles below; neither can be granted from here."}
        </p>

        <AdminActions user={user} onChanged={onChanged} />
      </div>
    </div>
  );
}

/**
 * Administrator-only actions (F1). The API enforces every rule; this only
 * avoids offering a control that can only fail (your own account; making a
 * customer into staff).
 */
function AdminActions({
  user,
  onChanged,
}: {
  user: StaffUserDetail;
  onChanged: (user: StaffUserDetail) => void;
}) {
  const { user: me } = useAuth();
  const [confirming, setConfirming] = useState<"" | "deactivate" | "two-factor">("");
  const [removing, setRemoving] = useState(false);
  const [reason, setReason] = useState("");
  const [role, setRole] = useState<Role>(user.role as Role);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!me || !holds(me, "users.manage")) return null;
  if (me.id === user.id) {
    return (
      <p className="mt-5 text-small text-body">
        This is your own account. Another administrator can change it.
      </p>
    );
  }

  const inBackOffice = user.role === "STAFF" || user.role === "ADMIN";

  /** One question open at a time, each starting with an empty reason. */
  function ask(question: typeof confirming) {
    setConfirming(question);
    setReason("");
    setError("");
  }

  async function act(action: () => Promise<StaffUserDetail>) {
    setBusy(true);
    setError("");
    try {
      onChanged(await action());
      setConfirming("");
      setReason("");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "That did not work.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-5 space-y-4 rounded-input border border-border p-4" aria-label="Administrator actions">
      <h3 className="text-base font-semibold text-ink">Administrator actions</h3>

      {error && (
        <p role="alert" className="rounded-input bg-tone-danger-bg px-3 py-2 text-small text-tone-danger">
          {error}
        </p>
      )}

      {inBackOffice && (
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Back-office role" id="user-role" className="min-w-56">
            <Select
              value={role}
              onChange={(event) => setRole(event.target.value as Role)}
              className="text-small"
            >
              <option value="STAFF">Staff</option>
              <option value="ADMIN">Administrator</option>
              <option value="CUSTOMER">No back-office access</option>
            </Select>
          </Field>
          <Button
            variant="secondary"
            size="sm"
            disabled={busy || role === user.role}
            onClick={() => void act(() => changeUserRole(user.id, role))}
          >
            Change role
          </Button>
        </div>
      )}

      {user.two_factor_enabled &&
        (confirming === "two-factor" ? (
          <div className="space-y-3">
            <Field
              label="Reason (kept in the audit log)"
              id="two-factor-reason"
              hint="Check who is asking first, by a phone number you already hold or in person."
            >
              <Input
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Lost phone and codes, checked by phone"
                maxLength={500}
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="destructive"
                size="sm"
                disabled={busy || !reason.trim()}
                onClick={() => setRemoving(true)}
              >
                Remove two-factor
              </Button>
              <Button variant="secondary" size="sm" onClick={() => ask("")}>
                Cancel
              </Button>
            </div>
            <ConfirmDialog
              open={removing}
              title="Remove two-factor?"
              description={`${user.email} is signed out everywhere, told by email, and can then sign in with only their password.`}
              confirmLabel="Confirm removal"
              destructive
              busy={busy}
              onConfirm={() =>
                void act(() => removeUserTwoFactor(user.id, reason.trim())).then(() => setRemoving(false))
              }
              onCancel={() => setRemoving(false)}
            />
          </div>
        ) : (
          <Button variant="danger-outline" size="sm" onClick={() => ask("two-factor")} className="mr-2">
            Remove two-factor
          </Button>
        ))}

      {user.is_active ? (
        confirming === "deactivate" ? (
          <div className="space-y-3">
            <Field
              label="Reason (kept in the audit log)"
              id="deactivate-reason"
              hint="They are signed out everywhere and cannot sign in until reactivated."
            >
              <Input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="destructive"
                size="sm"
                disabled={busy}
                onClick={() => void act(() => deactivateUser(user.id, reason.trim()))}
              >
                Confirm deactivation
              </Button>
              <Button variant="secondary" size="sm" onClick={() => ask("")}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="danger-outline" size="sm" onClick={() => ask("deactivate")}>
            Deactivate account
          </Button>
        )
      ) : (
        <Button
          variant="secondary"
          size="sm"
          disabled={busy}
          onClick={() => void act(() => reactivateUser(user.id))}
        >
          Reactivate account
        </Button>
      )}
    </section>
  );
}

function Section({
  title,
  href,
  children,
}: {
  title: string;
  /** A screen path; see routing.tsx. */
  href: string;
  children: React.ReactNode;
}) {
  const routing = useBackofficeRouting();
  return (
    <div className="mt-5">
      <div className="mb-2 flex items-baseline justify-between">
        <h3 className="eyebrow text-label">{title}</h3>
        <Link href={routing.href(href)} className="inline-flex min-h-11 items-center text-small font-semibold text-action hover:underline">
          Open →
        </Link>
      </div>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function Row({ title, subtitle, status }: { title: React.ReactNode; subtitle: string; status: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-input border border-border px-3 py-2 text-small">
      <div className="min-w-0">
        <p className="truncate font-medium text-ink">{title}</p>
        <p className="truncate text-caption text-body">{subtitle}</p>
      </div>
      {status}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-input border border-dashed border-control px-3 py-4 text-center text-small text-body">{children}</p>;
}
