"use client";

/**
 * Distributor tiers and the states applicants can cover (Phase 6, CMS-5).
 *
 * A tier is a band of state counts: an approved distributor covering that
 * many states lands in it. The states list is what the application form
 * offers. Both were Django-admin only.
 *
 * Administrators only. The server enforces the rest and its refusals are
 * shown as sent: anything applications use cannot be deleted (hide it
 * instead), and a state a shipping rule names cannot be renamed or deleted,
 * because rules match states by exact name.
 */

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";

import { ApiError } from "@kuyash/api/client";
import { ActionMessage, type Notice } from "@kuyash/ui/ActionMessage";
import {
  createState,
  createDistributorTier,
  deleteState,
  deleteDistributorTier,
  listStaffStates,
  listDistributorTiers,
  updateState,
  updateDistributorTier,
  type StaffState,
  type StaffTier,
  type TierInput,
} from "@kuyash/api/admin";
import { DataScreen } from "../parts/DataScreen";
import { Button } from "@kuyash/ui/Button";
import { IconButton } from "@kuyash/ui/IconButton";
import { ConfirmDialog } from "@kuyash/ui/ConfirmDialog";
import { FormField } from "@kuyash/ui/FormField";
import { FormSelect } from "@kuyash/ui/FormSelect";
import { FormTextarea } from "@kuyash/ui/FormTextarea";
import { useAuth } from "@kuyash/auth/AuthContext";
import { holds } from "@kuyash/auth/abilities";
import { ZONES, zoneLabel } from "@kuyash/site-kit/lib/zones";


function band(tier: Pick<StaffTier, "min_states" | "max_states">): string {
  if (tier.max_states === null) return `${tier.min_states} or more states`;
  return `${tier.min_states} to ${tier.max_states} states`;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default function DistributionClient() {
  const { user } = useAuth();
  const isAdministrator = holds(user, "distribution.edit");

  const [tiers, setTiers] = useState<StaffTier[]>([]);
  const [states, setStates] = useState<StaffState[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /**
   * The latest result and where it belongs (P8-F-6): `tier-<id>` and
   * `state-<id>` (that row), `tier-new` and `state-new` (the add forms), and
   * `tiers` and `states` (the top of a list, for one that was deleted). It
   * used to be the banner at the top of the screen, ~500 px above "Add tier".
   */
  const [notice, setNotice] = useState<Notice | null>(null);
  const [editingTier, setEditingTier] = useState<string | null>(null);
  /** The tier or state the delete dialog is asking about. */
  const [deleting, setDeleting] = useState<
    { kind: "tier"; tier: StaffTier } | { kind: "state"; state: StaffState } | null
  >(null);

  const load = useCallback(async () => {
    try {
      const [fetchedTiers, fetchedStates] = await Promise.all([listDistributorTiers(), listStaffStates()]);
      setTiers(fetchedTiers);
      setStates(fetchedStates);
      setError("");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load tiers and states.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdministrator) void load();
  }, [isAdministrator, load]);

  /** Do one thing and report it at `at`, or at `doneAt` when it worked. */
  async function run(
    action: () => Promise<unknown>,
    success: string,
    at: string,
    doneAt = at,
  ): Promise<boolean> {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      setNotice({ at: doneAt, tone: "success", text: success });
      void load();
      return true;
    } catch (caught) {
      setNotice({
        at,
        tone: "danger",
        text: caught instanceof ApiError ? caught.message : "That did not work.",
      });
      return false;
    } finally {
      setBusy(false);
    }
  }

  // The menu hides this screen from staff; this covers a typed-in URL. The
  // API refuses staff writes regardless.
  if (user && !isAdministrator) {
    return (
      <DataScreen title="Tiers and states" loading={false}>
        <p className="rounded-card bg-white p-6 text-small text-body shadow-card">
          Only an administrator can change distributor tiers and states.
        </p>
      </DataScreen>
    );
  }

  return (
    <DataScreen
      title="Tiers and states"
      description="Which tier a distributor lands in, and which states applicants can cover."
      loading={loading}
      error={error}
    >
      <section className="rounded-card bg-white p-6 shadow-card">
        <h2 className="mb-1 text-lead font-semibold text-ink">Distributor tiers</h2>
        <p className="mb-4 text-small text-body">
          An approved distributor gets the tier whose band covers the number of states they
          serve. When bands overlap, the one with the higher minimum wins. A tier applications
          already have cannot be deleted; hide it instead.
        </p>
        <ActionMessage notice={notice} at="tiers" className="mb-4" />

        <ul className="mb-6 divide-y divide-border">
          {tiers.map((tier) => (
            <li key={tier.id} className="py-3 text-small">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  <strong className="font-semibold text-ink">{tier.name}</strong>{" "}
                  <span className="text-body">
                    {tier.code} · {band(tier)} · {plural(tier.application_count, "application")}
                    {!tier.is_active && " · hidden"}
                  </span>
                </span>
                <span className="flex items-center gap-1">
                  <IconButton
                    icon={Pencil}
                    label={`Edit ${tier.name}`}
                    aria-expanded={editingTier === tier.id}
                    onClick={() => setEditingTier((open) => (open === tier.id ? null : tier.id))}
                  />
                  <Button variant="quiet" size="sm" className="px-3" disabled={busy}
                    aria-label={`${tier.is_active ? "Hide" : "Show"} ${tier.name}`}
                    onClick={() =>
                      void run(
                        () => updateDistributorTier(tier.id, { is_active: !tier.is_active }),
                        tier.is_active ? `${tier.name} is hidden.` : `${tier.name} is back.`,
                        `tier-${tier.id}`,
                      )
                    }
                  >
                    {tier.is_active ? "Hide" : "Show"}
                  </Button>
                  <IconButton
                    icon={Trash2}
                    label={`Delete ${tier.name}`}
                    tone="danger"
                    disabled={busy}
                    onClick={() => setDeleting({ kind: "tier", tier })}
                  />
                </span>
              </div>
              {editingTier === tier.id ? (
                <TierForm
                  label={`Edit ${tier.name}`}
                  tier={tier}
                  busy={busy}
                  submitLabel="Save"
                  message={<ActionMessage notice={notice} at={`tier-${tier.id}`} />}
                  onSubmit={(input) =>
                    void run(
                      () => updateDistributorTier(tier.id, input),
                      `${input.name ?? tier.name} saved.`,
                      `tier-${tier.id}`,
                    ).then((saved) => saved && setEditingTier(null))
                  }
                />
              ) : (
                <ActionMessage notice={notice} at={`tier-${tier.id}`} className="mt-2" />
              )}
            </li>
          ))}
          {tiers.length === 0 && <li className="py-2 text-small text-body">No tiers yet.</li>}
        </ul>

        <h3 className="mb-2 text-base font-semibold text-ink">Add a tier</h3>
        <TierForm
          label="New tier"
          busy={busy}
          submitLabel="Add tier"
          withCode
          message={<ActionMessage notice={notice} at="tier-new" />}
          onSubmit={(input) => void run(() => createDistributorTier(input), "Tier added.", "tier-new")}
        />
      </section>

      <section className="rounded-card bg-white p-6 shadow-card">
        <h2 className="mb-1 text-lead font-semibold text-ink">States</h2>
        <p className="mb-4 text-small text-body">
          What the distributor application offers. A hidden state is not offered to new
          applicants. A state applications cover cannot be deleted, and a state a delivery rule
          names cannot be renamed or deleted: change the rule first.
        </p>
        <ActionMessage notice={notice} at="states" className="mb-4" />

        <ul className="mb-6 grid gap-x-6 divide-y divide-border sm:grid-cols-2 sm:divide-y-0">
          {states.map((state) => (
            <li key={state.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1 text-small">
              <span>
                <strong className="font-semibold text-ink">{state.name}</strong>{" "}
                <span className="text-body">
                  {state.code} · {zoneLabel(state.zone)}
                  {state.application_count > 0 &&
                    ` · ${plural(state.application_count, "application")}`}
                  {!state.is_active && " · hidden"}
                </span>
              </span>
              <span className="flex items-center gap-1">
                <Button variant="quiet" size="sm" className="px-3" disabled={busy}
                  aria-label={`${state.is_active ? "Hide" : "Show"} ${state.name}`}
                  onClick={() =>
                    void run(
                      () => updateState(state.id, { is_active: !state.is_active }),
                      state.is_active ? `${state.name} is hidden.` : `${state.name} is back.`,
                      `state-${state.id}`,
                    )
                  }
                >
                  {state.is_active ? "Hide" : "Show"}
                </Button>
                <IconButton
                  icon={Trash2}
                  label={`Delete ${state.name}`}
                  tone="danger"
                  disabled={busy}
                  onClick={() => setDeleting({ kind: "state", state })}
                />
              </span>
              <ActionMessage notice={notice} at={`state-${state.id}`} className="w-full" />
            </li>
          ))}
        </ul>

        <NewStateForm
          busy={busy}
          onSubmit={(input, reset) =>
            void run(() => createState(input), `${input.name} added.`, "state-new").then(
              (saved) => saved && reset(),
            )
          }
        />
        <ActionMessage notice={notice} at="state-new" className="mt-3" />
      </section>

      <ConfirmDialog
        open={deleting !== null}
        title={deleting?.kind === "state" ? "Delete this state?" : "Delete this tier?"}
        description={
          deleting?.kind === "tier"
            ? `Delete ${deleting.tier.name}? A tier applications already have cannot be deleted; hide it instead.`
            : deleting?.kind === "state"
              ? `Delete ${deleting.state.name}? A state applications cover, or a delivery rule names, cannot be deleted; hide it instead.`
              : undefined
        }
        confirmLabel={deleting?.kind === "state" ? "Delete state" : "Delete tier"}
        destructive
        busy={busy}
        onConfirm={() => {
          const target = deleting;
          if (!target) return;
          const done = () => setDeleting(null);
          // A refusal is read on the row; once deleted, the row is gone, so
          // the list says so.
          if (target.kind === "tier") {
            void run(
              () => deleteDistributorTier(target.tier.id),
              `${target.tier.name} deleted.`,
              `tier-${target.tier.id}`,
              "tiers",
            ).finally(done);
          } else {
            void run(
              () => deleteState(target.state.id),
              `${target.state.name} deleted.`,
              `state-${target.state.id}`,
              "states",
            ).finally(done);
          }
        }}
        onCancel={() => setDeleting(null)}
      />
    </DataScreen>
  );
}

function TierForm({
  label,
  tier,
  busy,
  submitLabel,
  withCode = false,
  message,
  onSubmit,
}: {
  label: string;
  tier?: StaffTier;
  busy: boolean;
  submitLabel: string;
  withCode?: boolean;
  /** This form's result, shown above its button (P8-F-6). */
  message?: ReactNode;
  onSubmit: (input: TierInput) => void;
}) {
  const [code, setCode] = useState("");
  const [name, setName] = useState(tier?.name ?? "");
  const [description, setDescription] = useState(tier?.description ?? "");
  const [min, setMin] = useState(tier ? String(tier.min_states) : "");
  const [max, setMax] = useState(tier?.max_states != null ? String(tier.max_states) : "");
  const prefix = tier ? `tier-${tier.id}` : "tier-new";

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const input: TierInput = {
      ...(withCode && { code: code.trim().toUpperCase() }),
      name: name.trim(),
      description: description.trim(),
      min_states: Number(min),
      max_states: max.trim() ? Number(max) : null,
    };
    onSubmit(input);
  }

  return (
    <form aria-label={label} onSubmit={submit}
      className="mt-3 space-y-3 rounded-card border border-border bg-canvas p-4">
      <div className="grid gap-3 sm:grid-cols-4">
        {withCode && (
          <FormField label="Code" name={`${prefix}-code`} value={code}
            onChange={(e) => setCode(e.target.value)} placeholder="e.g. NATIONAL" required />
        )}
        <FormField label="Name" name={`${prefix}-name`} value={name}
          onChange={(e) => setName(e.target.value)} placeholder="e.g. National" required />
        <FormField label="Fewest states" name={`${prefix}-min`} type="number" value={min}
          onChange={(e) => setMin(e.target.value)} required />
        <FormField label="Most states (empty for no limit)" name={`${prefix}-max`} type="number"
          value={max} onChange={(e) => setMax(e.target.value)} />
      </div>
      <FormTextarea label="Description" name={`${prefix}-description`} value={description}
        rows={2} onChange={(e) => setDescription(e.target.value)}
        placeholder="Shown to applicants beside the band." />
      {message}
      <Button type="submit" size="sm" disabled={busy || !name.trim() || !min.trim() || (withCode && !code.trim())}>
        {withCode && <Plus className="h-4 w-4" aria-hidden />} {submitLabel}
      </Button>
    </form>
  );
}

function NewStateForm({
  busy,
  onSubmit,
}: {
  busy: boolean;
  onSubmit: (input: { name: string; code: string; zone: string }, reset: () => void) => void;
}) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [zone, setZone] = useState("");

  return (
    <form aria-label="New state"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({ name: name.trim(), code: code.trim().toUpperCase(), zone }, () => {
          setName("");
          setCode("");
          setZone("");
        });
      }}
      className="flex flex-wrap items-end gap-3">
      <FormField label="Name" name="state-name" value={name}
        onChange={(e) => setName(e.target.value)} placeholder="e.g. Lagos" required />
      <FormField label="Code" name="state-code" value={code}
        onChange={(e) => setCode(e.target.value)} placeholder="e.g. LA" required />
      <FormSelect label="Zone" name="state-zone" value={zone}
        onChange={(e) => setZone(e.target.value)}
        options={[{ value: "", label: "Choose a zone" }, ...ZONES]} required />
      <Button type="submit" size="sm" disabled={busy || !name.trim() || !code.trim() || !zone}>
        <Plus className="h-4 w-4" aria-hidden /> Add state
      </Button>
    </form>
  );
}
