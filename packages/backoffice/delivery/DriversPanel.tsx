"use client";

/**
 * The fleet: who drives, and which account signs in to the driver app as them
 * (P8-F-3).
 *
 * The driver app refuses an account that is not linked to a driver and tells
 * the person to "ask an administrator to link your account", but nothing in
 * the back office could. Here an administrator edits a driver, links the
 * account by the email it signed up with, unlinks it by clearing the email,
 * and deactivates or reactivates the driver. Staff see the list and change
 * nothing (spec 24, decision 4); the API refuses them regardless.
 *
 * What a change did is reported through `onChanged`, to the screen's own
 * message: the screen reloads after it, which remounts this panel, so a
 * message kept here would be gone before anyone read it.
 */

import { useState } from "react";

import { ApiError } from "@kuyash/api/client";
import { updateDriver, type Driver } from "@kuyash/api/admin";
import { Button } from "@kuyash/ui/Button";
import { Field, Input } from "@kuyash/ui/Field";
import { validateEmail, validatePersonName, validatePhone } from "@kuyash/site-kit/lib/validation";
import { InlineForm } from "../parts/InlineForm";
import { TonePill } from "../parts/TonePill";

type Draft = { name: string; phone: string; registration: string; email: string };
type Problems = { name?: string; phone?: string; email?: string; form?: string };

export function DriversPanel({
  drivers,
  canManage,
  onChanged,
}: {
  drivers: Driver[];
  canManage: boolean;
  /** After a change: say what happened, and reload the board. */
  onChanged: (message: string) => void;
}) {
  const [editing, setEditing] = useState<Driver | null>(null);
  const [draft, setDraft] = useState<Draft>({ name: "", phone: "", registration: "", email: "" });
  const [problems, setProblems] = useState<Problems>({});
  const [busy, setBusy] = useState(false);

  if (drivers.length === 0) return null;

  function open(driver: Driver) {
    setProblems({});
    setDraft({
      name: driver.full_name,
      phone: driver.phone,
      registration: driver.vehicle_registration,
      email: driver.login_email ?? "",
    });
    setEditing(driver);
  }

  async function save(driver: Driver) {
    const email = draft.email.trim();
    const checked: Problems = {
      name: validatePersonName(draft.name),
      phone: validatePhone(draft.phone),
      email: email ? validateEmail(email) : undefined,
    };
    if (checked.name || checked.phone || checked.email) {
      setProblems(checked);
      return;
    }

    // The link is sent only when it changes: an email links that account, an
    // emptied one unlinks it, and an untouched one is left out so the API
    // records no link change.
    const before = driver.login_email ?? "";
    const link = email.toLowerCase() === before.toLowerCase() ? {} : { user_email: email || null };

    setBusy(true);
    try {
      await updateDriver(driver.id, {
        full_name: draft.name.trim(),
        phone: draft.phone.trim(),
        vehicle_registration: draft.registration.trim(),
        ...link,
      });
      setEditing(null);
      onChanged(linkMessage(draft.name.trim(), before, email));
    } catch (caught) {
      setProblems(fromApi(caught));
    } finally {
      setBusy(false);
    }
  }

  async function setActive(driver: Driver, active: boolean) {
    setProblems({});
    try {
      await updateDriver(driver.id, { is_active: active });
      onChanged(
        active ? `${driver.full_name} is active again.` : `${driver.full_name} is inactive and cannot be given a run.`,
      );
    } catch (caught) {
      setProblems({ form: caught instanceof ApiError ? caught.message : "That did not work." });
    }
  }

  return (
    <section aria-labelledby="drivers-heading" className="rounded-card bg-white p-5 shadow-card">
      <h2 id="drivers-heading" className="text-base font-semibold text-ink">
        Drivers
      </h2>
      <p className="mt-0.5 text-caption text-body">
        A driver signs in to the driver app with the account linked here.
      </p>

      {problems.form && !editing && (
        <p role="alert" className="mt-3 rounded-input bg-tone-danger-bg px-4 py-3 text-small text-tone-danger">
          {problems.form}
        </p>
      )}

      <ul className="mt-3 divide-y divide-border">
        {drivers.map((driver) => (
          <li key={driver.id} className="py-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-48 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-small font-medium text-ink">
                  {driver.full_name}
                  {!driver.is_active && <TonePill tone="neutral">Inactive</TonePill>}
                </p>
                <p className="text-caption text-body">
                  {driver.phone}
                  {driver.vehicle_registration && ` · ${driver.vehicle_registration}`}
                </p>
                <p className="text-caption text-body">
                  {driver.login_email ?? <span className="text-tone-warning">No account linked</span>}
                </p>
              </div>

              {canManage && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={`Edit ${driver.full_name}`}
                    aria-expanded={editing?.id === driver.id}
                    onClick={() => open(driver)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="quiet"
                    size="sm"
                    aria-label={`${driver.is_active ? "Deactivate" : "Reactivate"} ${driver.full_name}`}
                    onClick={() => void setActive(driver, !driver.is_active)}
                  >
                    {driver.is_active ? "Deactivate" : "Reactivate"}
                  </Button>
                </div>
              )}
            </div>

            {editing?.id === driver.id && (
              <InlineForm
                label={`Edit ${driver.full_name}`}
                submitLabel="Save driver"
                busy={busy}
                onSubmit={() => void save(driver)}
                onCancel={() => setEditing(null)}
                className="mt-3 max-w-xl bg-canvas shadow-none"
              >
                {problems.form && (
                  <p role="alert" className="text-small text-tone-danger">
                    {problems.form}
                  </p>
                )}
                <Field label="Full name" error={problems.name} required>
                  <Input
                    value={draft.name}
                    onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                    autoComplete="off"
                  />
                </Field>
                <Field label="Phone number" error={problems.phone} required>
                  <Input
                    type="tel"
                    value={draft.phone}
                    onChange={(event) => setDraft({ ...draft, phone: event.target.value })}
                    autoComplete="off"
                  />
                </Field>
                <Field label="Vehicle registration (optional)">
                  <Input
                    value={draft.registration}
                    onChange={(event) => setDraft({ ...draft, registration: event.target.value })}
                    autoComplete="off"
                  />
                </Field>
                <Field
                  label="Account email (optional)"
                  hint="The email they signed up with. Clear it to take the driver app away."
                  error={problems.email}
                >
                  <Input
                    type="email"
                    value={draft.email}
                    onChange={(event) => setDraft({ ...draft, email: event.target.value })}
                    autoComplete="off"
                  />
                </Field>
              </InlineForm>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What saving did to the driver app, in plain words. */
function linkMessage(name: string, before: string, after: string): string {
  if (before.toLowerCase() === after.toLowerCase()) return `${name} saved.`;
  if (!after) return `${name} saved. ${before} no longer signs in to the driver app.`;
  return `${name} saved. ${after} can now sign in to the driver app.`;
}

/** The API's refusal, on the field it is about. */
function fromApi(caught: unknown): Problems {
  if (!(caught instanceof ApiError)) return { form: "That did not work." };
  const field = (name: string) => caught.fieldErrors[name]?.[0];
  const problems: Problems = {
    name: field("full_name"),
    phone: field("phone"),
    email: field("user_email"),
  };
  if (!problems.name && !problems.phone && !problems.email) problems.form = caught.message;
  return problems;
}
