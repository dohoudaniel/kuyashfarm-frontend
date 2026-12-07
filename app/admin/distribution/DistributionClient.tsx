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

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";

import { ApiError } from "@/lib/api/client";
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
} from "@/lib/api/admin";
import { DataScreen } from "@/components/admin/DataScreen";
import { FormField } from "@/components/ui/FormField";
import { FormSelect } from "@/components/ui/FormSelect";
import { FormTextarea } from "@/components/ui/FormTextarea";
import { useAuth } from "@/lib/context/AuthContext";

const ZONES = [
  { value: "NORTH_CENTRAL", label: "North Central" },
  { value: "NORTH_EAST", label: "North East" },
  { value: "NORTH_WEST", label: "North West" },
  { value: "SOUTH_EAST", label: "South East" },
  { value: "SOUTH_SOUTH", label: "South South" },
  { value: "SOUTH_WEST", label: "South West" },
];

const zoneLabel = (zone: string) => ZONES.find((z) => z.value === zone)?.label ?? zone;

function band(tier: Pick<StaffTier, "min_states" | "max_states">): string {
  if (tier.max_states === null) return `${tier.min_states} or more states`;
  return `${tier.min_states} to ${tier.max_states} states`;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default function DistributionClient() {
  const { user } = useAuth();
  const isAdministrator = user?.role === "ADMIN";

  const [tiers, setTiers] = useState<StaffTier[]>([]);
  const [states, setStates] = useState<StaffState[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editingTier, setEditingTier] = useState<string | null>(null);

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

  async function run(action: () => Promise<unknown>, success: string): Promise<boolean> {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await action();
      setMessage(success);
      void load();
      return true;
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "That did not work.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  // The menu hides this screen from staff; this covers a typed-in URL. The
  // API refuses staff writes regardless.
  if (user && !isAdministrator) {
    return (
      <DataScreen title="Tiers & states" loading={false}>
        <p className="rounded-2xl bg-white p-6 text-sm text-gray-600 shadow-sm">
          Only an administrator can change distributor tiers and states.
        </p>
      </DataScreen>
    );
  }

  return (
    <DataScreen
      title="Tiers & states"
      description="Which tier a distributor lands in, and which states applicants can cover."
      loading={loading}
      error={error}
      message={message}
    >
      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="mb-1 font-semibold text-gray-900">Distributor tiers</h2>
        <p className="mb-4 text-sm text-gray-600">
          An approved distributor gets the tier whose band covers the number of states they
          serve. When bands overlap, the one with the higher minimum wins. A tier applications
          already have cannot be deleted; hide it instead.
        </p>

        <ul className="mb-6 divide-y divide-gray-100">
          {tiers.map((tier) => (
            <li key={tier.id} className="py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  <strong>{tier.name}</strong>{" "}
                  <span className="text-gray-500">
                    {tier.code} · {band(tier)} · {plural(tier.application_count, "application")}
                    {!tier.is_active && " · hidden"}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <button type="button" aria-label={`Edit ${tier.name}`}
                    aria-expanded={editingTier === tier.id}
                    onClick={() => setEditingTier((open) => (open === tier.id ? null : tier.id))}
                    className="text-gray-500 hover:text-gray-900">
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button type="button" disabled={busy}
                    aria-label={`${tier.is_active ? "Hide" : "Show"} ${tier.name}`}
                    onClick={() =>
                      void run(
                        () => updateDistributorTier(tier.id, { is_active: !tier.is_active }),
                        tier.is_active ? `${tier.name} is hidden.` : `${tier.name} is back.`,
                      )
                    }
                    className="rounded-lg px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50">
                    {tier.is_active ? "Hide" : "Show"}
                  </button>
                  <button type="button" disabled={busy} aria-label={`Delete ${tier.name}`}
                    onClick={() => void run(() => deleteDistributorTier(tier.id), `${tier.name} deleted.`)}
                    className="text-gray-500 hover:text-red-600 disabled:opacity-50">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </span>
              </div>
              {editingTier === tier.id && (
                <TierForm
                  label={`Edit ${tier.name}`}
                  tier={tier}
                  busy={busy}
                  submitLabel="Save"
                  onSubmit={(input) =>
                    void run(() => updateDistributorTier(tier.id, input), `${input.name ?? tier.name} saved.`)
                      .then((saved) => saved && setEditingTier(null))
                  }
                />
              )}
            </li>
          ))}
          {tiers.length === 0 && <li className="py-2 text-sm text-gray-500">No tiers yet.</li>}
        </ul>

        <h3 className="mb-2 text-sm font-semibold text-gray-900">Add a tier</h3>
        <TierForm
          label="New tier"
          busy={busy}
          submitLabel="Add tier"
          withCode
          onSubmit={(input) => void run(() => createDistributorTier(input), "Tier added.")}
        />
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="mb-1 font-semibold text-gray-900">States</h2>
        <p className="mb-4 text-sm text-gray-600">
          What the distributor application offers. A hidden state is not offered to new
          applicants. A state applications cover cannot be deleted, and a state a delivery rule
          names cannot be renamed or deleted: change the rule first.
        </p>

        <ul className="mb-6 grid gap-x-6 divide-y divide-gray-100 sm:grid-cols-2 sm:divide-y-0">
          {states.map((state) => (
            <li key={state.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span>
                <strong>{state.name}</strong>{" "}
                <span className="text-gray-500">
                  {state.code} · {zoneLabel(state.zone)}
                  {state.application_count > 0 &&
                    ` · ${plural(state.application_count, "application")}`}
                  {!state.is_active && " · hidden"}
                </span>
              </span>
              <span className="flex items-center gap-2">
                <button type="button" disabled={busy}
                  aria-label={`${state.is_active ? "Hide" : "Show"} ${state.name}`}
                  onClick={() =>
                    void run(
                      () => updateState(state.id, { is_active: !state.is_active }),
                      state.is_active ? `${state.name} is hidden.` : `${state.name} is back.`,
                    )
                  }
                  className="rounded-lg px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50">
                  {state.is_active ? "Hide" : "Show"}
                </button>
                <button type="button" disabled={busy} aria-label={`Delete ${state.name}`}
                  onClick={() => void run(() => deleteState(state.id), `${state.name} deleted.`)}
                  className="text-gray-500 hover:text-red-600 disabled:opacity-50">
                  <Trash2 className="h-4 w-4" />
                </button>
              </span>
            </li>
          ))}
        </ul>

        <NewStateForm
          busy={busy}
          onSubmit={(input, reset) =>
            void run(() => createState(input), `${input.name} added.`).then(
              (saved) => saved && reset(),
            )
          }
        />
      </section>
    </DataScreen>
  );
}

function TierForm({
  label,
  tier,
  busy,
  submitLabel,
  withCode = false,
  onSubmit,
}: {
  label: string;
  tier?: StaffTier;
  busy: boolean;
  submitLabel: string;
  withCode?: boolean;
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
      className="mt-3 space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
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
      <button type="submit" disabled={busy || !name.trim() || !min.trim() || (withCode && !code.trim())}
        className="flex items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-secondary disabled:opacity-50">
        {withCode && <Plus className="h-4 w-4" />} {submitLabel}
      </button>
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
      <button type="submit" disabled={busy || !name.trim() || !code.trim() || !zone}
        className="flex items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-secondary disabled:opacity-50">
        <Plus className="h-4 w-4" /> Add state
      </button>
    </form>
  );
}
