"use client";

/**
 * Dispatch: planning runs, loading vans, setting routes.
 *
 * The van is the unit of work, not the order. Everything here is arranged
 * around one question — what is going out today, in what order, with whom —
 * because that is the question being asked when a customer rings.
 *
 * Route order is set explicitly with the up/down controls rather than left to
 * the order things were added. A list that sorts itself by creation time is a
 * van doing an extra forty kilometres, and nobody notices because all the
 * deliveries still happen.
 *
 * While a run is planned, an order can be taken off it and the run itself
 * cancelled (P8-G-2). Cancelled runs are not listed: the overview leaves them
 * out too, and the board is for what is going out.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Plus, RefreshCw, Truck, X } from "lucide-react";

import { ApiError } from "@kuyash/api/client";
import {
  addStop,
  assignDriver,
  cancelRun,
  createDriver,
  listDrivers,
  listRuns,
  planRun,
  removeStop,
  reorderStops,
  startRun,
  type DeliveryRun,
  type DeliveryStop,
  type Driver,
} from "@kuyash/api/admin";
import { DataScreen, StatusPill } from "../parts/DataScreen";
import { Button } from "@kuyash/ui/Button";
import { IconButton } from "@kuyash/ui/IconButton";
import { EmptyState } from "@kuyash/ui/EmptyState";
import { ConfirmDialog } from "@kuyash/ui/ConfirmDialog";
import { Field, Input, Select } from "@kuyash/ui/Field";
import { validateEmail, validatePersonName, validatePhone } from "@kuyash/site-kit/lib/validation";
import { InlineForm } from "../parts/InlineForm";
import { ActionMessage, type Notice } from "@kuyash/ui/ActionMessage";
import { DriversPanel } from "./DriversPanel";
import { useAuth } from "@kuyash/auth/AuthContext";
import { holds } from "@kuyash/auth/abilities";
import { clock, minutesOf, runTitle } from "../overview/farmDay";

const NO_DRIVER = { name: "", phone: "", registration: "", email: "" };

export default function DeliveryClient() {
  // Staff see drivers and plan runs; only an administrator adds a driver
  // (spec 24, decision 4). The API refuses it regardless.
  const { user } = useAuth();
  const managesDrivers = holds(user, "drivers.manage");
  const [runs, setRuns] = useState<DeliveryRun[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  /**
   * The latest result and where it belongs (P8-F-6): `driver-form` and
   * `driver-added` (where that form was), `plan`,
   * `runs` (above the list, for a run that is gone), `run-<id>`, `load-<id>`
   * (inside that run's load form) and `drivers`. Everything used to go to the
   * banner at the top of the screen, out of sight of the button pressed.
   */
  const [notice, setNotice] = useState<Notice | null>(null);
  // The spinner is for the first load only. Swapping the runs for it on every
  // reload after an action dropped the page back to the top (P8-F-6).
  const loaded = useRef(false);

  // A run may be planned before its driver is known (SA-8a.2): the overview
  // then says it still needs one, and the driver is set on the run below.
  const [newRun, setNewRun] = useState({ driver: "", scheduled_for: today(), name: "", departs_at: "" });

  // The add-driver form, open or not, and what is typed in it.
  const [addingDriver, setAddingDriver] = useState(false);
  const [driver, setDriver] = useState(NO_DRIVER);
  const [driverErrors, setDriverErrors] = useState<{ name?: string; phone?: string; email?: string }>({});

  // The run whose load-an-order form is open, and the order number typed.
  const [loadingInto, setLoadingInto] = useState("");
  const [orderNumber, setOrderNumber] = useState("");

  // The run whose cancel confirmation is open, and the stop whose take-off
  // confirmation is open. Every back-office delete asks first (BF-1).
  const [cancelling, setCancelling] = useState<DeliveryRun | null>(null);
  const [takingOff, setTakingOff] = useState<{ run: DeliveryRun; stop: DeliveryStop } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!loaded.current) setLoading(true);
    try {
      const [fetchedRuns, fetchedDrivers] = await Promise.all([listRuns(), listDrivers()]);
      setRuns(fetchedRuns.filter((entry) => entry.status !== "CANCELLED"));
      setDrivers(fetchedDrivers);
      loaded.current = true;
      setError("");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load the delivery board.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /**
   * Do one thing and report it at `at`, or at `doneAt` when it worked (a load
   * form closes, a cancelled run goes). True when it worked.
   */
  async function run<T>(action: () => Promise<T>, success: string, at: string, doneAt = at) {
    setNotice(null);
    try {
      await action();
      setNotice({ at: doneAt, tone: "success", text: success });
      void load();
      return true;
    } catch (caught) {
      // The server owns every rule here — not packed yet, already on a run,
      // nothing loaded — so its refusal is the explanation worth showing.
      setNotice({
        at,
        tone: "danger",
        text: caught instanceof ApiError ? caught.message : "That did not work.",
      });
      return false;
    }
  }

  function openDriverForm() {
    setDriver(NO_DRIVER);
    setDriverErrors({});
    setAddingDriver(true);
  }

  async function onAddDriver() {
    // Name and phone are required and checked as before; the registration
    // is optional and sent empty when left blank. The account email is
    // optional too, and sent only when given (P8-F-3): it links that account,
    // which then signs in to the driver app.
    const { name, phone, registration } = driver;
    const email = driver.email.trim();
    const problems = {
      name: validatePersonName(name),
      phone: validatePhone(phone),
      email: email ? validateEmail(email) : undefined,
    };
    if (problems.name || problems.phone || problems.email) {
      setDriverErrors(problems);
      return;
    }

    // The form stays open until the driver is added, so a refusal is read
    // beside what was typed and nothing has to be typed again.
    const added = await run(
      () =>
        createDriver({
          full_name: name,
          phone,
          vehicle_registration: registration,
          ...(email ? { user_email: email } : {}),
        }),
      email ? `${name} added to the fleet. ${email} can now sign in to the driver app.` : `${name} added to the fleet.`,
      "driver-form",
      "driver-added",
    );
    if (added) setAddingDriver(false);
  }

  function openLoadForm(runId: string) {
    setOrderNumber("");
    setLoadingInto(runId);
  }

  async function onLoadOrder(runId: string) {
    const number = orderNumber.trim();
    if (!number) return;
    // Closed only once it is loaded: a refusal keeps the number typed.
    const loadedOne = await run(() => addStop(runId, number), `${number} loaded.`, `load-${runId}`, `run-${runId}`);
    if (loadedOne) setLoadingInto("");
  }

  async function onCancelRun(target: DeliveryRun) {
    setBusy(true);
    await run(
      () => cancelRun(target.id),
      `${runTitle(target)} is cancelled. Its orders can go on another run.`,
      `run-${target.id}`,
      "runs",
    );
    setBusy(false);
    setCancelling(null);
  }

  async function onTakeOff(target: { run: DeliveryRun; stop: DeliveryStop }) {
    setBusy(true);
    await run(
      () => removeStop(target.run.id, target.stop.id),
      `${target.stop.order_number} is off the run. It can go on another one.`,
      `run-${target.run.id}`,
    );
    setBusy(false);
    setTakingOff(null);
  }

  /** Move one stop up or down, and send the whole order back. */
  async function move(target: DeliveryRun, index: number, direction: -1 | 1) {
    const ordered = [...target.stops].sort((a, b) => a.sequence - b.sequence);
    const swapWith = index + direction;
    if (swapWith < 0 || swapWith >= ordered.length) return;

    [ordered[index], ordered[swapWith]] = [ordered[swapWith]!, ordered[index]!];
    await run(
      () => reorderStops(target.id, ordered.map((stop) => stop.id)),
      "Route updated.",
      `run-${target.id}`,
    );
  }

  return (
    <DataScreen
      title="Delivery"
      description="One van, one day, several stops. The route order is the driving order."
      loading={loading}
      error={error}
      toolbar={
        <>
          {managesDrivers && (
            <Button variant="secondary" size="sm" onClick={openDriverForm} aria-expanded={addingDriver}>
              <Plus aria-hidden className="h-4 w-4" /> Add driver
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={() => void load()}>
            <RefreshCw aria-hidden className="h-4 w-4" /> Refresh
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        {/* Where the add-driver form was, once it closes. */}
        <ActionMessage notice={notice} at="driver-added" />
        {managesDrivers && addingDriver && (
          <InlineForm
            label="Add a driver"
            submitLabel="Add driver"
            onSubmit={() => void onAddDriver()}
            onCancel={() => setAddingDriver(false)}
            className="max-w-xl"
          >
            <h2 className="text-base font-semibold text-ink">Add a driver</h2>
            <Field label="Full name" error={driverErrors.name} required>
              <Input
                value={driver.name}
                onChange={(event) => setDriver({ ...driver, name: event.target.value })}
                autoComplete="off"
              />
            </Field>
            <Field label="Phone number" error={driverErrors.phone} required>
              <Input
                type="tel"
                value={driver.phone}
                onChange={(event) => setDriver({ ...driver, phone: event.target.value })}
                autoComplete="off"
              />
            </Field>
            <Field label="Vehicle registration (optional)">
              <Input
                value={driver.registration}
                onChange={(event) => setDriver({ ...driver, registration: event.target.value })}
                autoComplete="off"
              />
            </Field>
            <Field
              label="Account email (optional)"
              hint="The email they signed up with. That account then signs in to the driver app."
              error={driverErrors.email}
            >
              <Input
                type="email"
                value={driver.email}
                onChange={(event) => setDriver({ ...driver, email: event.target.value })}
                autoComplete="off"
              />
            </Field>
            <ActionMessage notice={notice} at="driver-form" />
          </InlineForm>
        )}

        <section className="rounded-card bg-white p-5 shadow-card">
          <h2 className="mb-3 text-base font-semibold text-ink">Plan a run</h2>

          {drivers.length === 0 && (
            <p className="mb-3 text-small text-body">
              {managesDrivers
                ? "No drivers yet. You can plan a run now and add a driver before it leaves."
                : "No drivers yet. You can plan a run now; an administrator adds drivers."}
            </p>
          )}
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Name (optional)" id="run-name" className="min-w-48">
              <Input
                value={newRun.name}
                onChange={(event) => setNewRun({ ...newRun, name: event.target.value })}
                placeholder="Run 1 · Abuja"
                autoComplete="off"
                className="text-small"
              />
            </Field>
            <Field label="Date" id="run-date">
              <Input
                type="date"
                value={newRun.scheduled_for}
                onChange={(event) => setNewRun({ ...newRun, scheduled_for: event.target.value })}
                className="text-small"
              />
            </Field>
            <Field label="Leaves at (optional)" id="run-departs">
              <Input
                type="time"
                value={newRun.departs_at}
                onChange={(event) => setNewRun({ ...newRun, departs_at: event.target.value })}
                className="text-small"
              />
            </Field>
            <Field label="Driver (optional)" id="run-driver" className="min-w-56">
              <DriverSelect drivers={drivers} value={newRun.driver} onChange={(value) => setNewRun({ ...newRun, driver: value })} />
            </Field>
            <Button
              size="sm"
              disabled={!newRun.scheduled_for}
              onClick={() =>
                void run(
                  () =>
                    planRun({
                      driver: newRun.driver || null,
                      scheduled_for: newRun.scheduled_for,
                      name: newRun.name.trim(),
                      departs_at: newRun.departs_at || null,
                    }),
                  newRun.driver
                    ? "Run planned. Load it with confirmed orders."
                    : "Run planned. Load it with confirmed orders, and give it a driver before it leaves.",
                  "plan",
                )
              }
            >
              Plan run
            </Button>
          </div>
          <ActionMessage notice={notice} at="plan" className="mt-3" />
        </section>

        <ActionMessage notice={notice} at="runs" />

        {runs.length === 0 ? (
          <EmptyState title="No runs yet." />
        ) : (
          runs.map((entry) => {
            const ordered = [...entry.stops].sort((a, b) => a.sequence - b.sequence);

            return (
              <section key={entry.id} className="rounded-card bg-white p-5 shadow-card">
                <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="flex flex-wrap items-center gap-2 text-base font-semibold text-ink">
                      <Truck aria-hidden className="h-4 w-4 text-body" />
                      {runTitle(entry)}
                      <StatusPill status={entry.status} />
                    </h2>
                    <p className="mt-0.5 text-caption text-body">
                      {entry.driver_name ?? <span className="font-semibold text-tone-danger">No driver yet</span>} ·{" "}
                      {new Date(entry.scheduled_for).toLocaleDateString("en-NG", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      })}
                      {minutesOf(entry.departs_at) !== null && ` · leaves ${clock(minutesOf(entry.departs_at)!)}`}{" "}
                      · {entry.stop_count} stop{entry.stop_count === 1 ? "" : "s"}
                    </p>
                  </div>

                  {entry.status === "PLANNED" && (
                    <div className="flex flex-wrap items-end gap-2">
                      <Field label="Driver" id={`run-${entry.id}-driver`} className="min-w-48">
                        <DriverSelect
                          drivers={drivers}
                          value={entry.driver ?? ""}
                          onChange={(value) =>
                            void run(
                              () => assignDriver(entry.id, value || null),
                              value ? "Driver set." : "Driver taken off the run.",
                              `run-${entry.id}`,
                            )
                          }
                        />
                      </Field>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openLoadForm(entry.id)}
                        aria-expanded={loadingInto === entry.id}
                      >
                        <Plus aria-hidden className="h-4 w-4" /> Load an order
                      </Button>
                      <Button
                        size="sm"
                        disabled={ordered.length === 0 || !entry.driver}
                        onClick={() =>
                          void run(
                            () => startRun(entry.id),
                            "The van has left. Orders are shipped.",
                            `run-${entry.id}`,
                          )
                        }
                      >
                        Start run
                      </Button>
                      <Button variant="quiet" size="sm" onClick={() => setCancelling(entry)}>
                        Cancel run
                      </Button>
                    </div>
                  )}
                </header>

                <ActionMessage notice={notice} at={`run-${entry.id}`} className="mb-4" />

                {loadingInto === entry.id && (
                  <InlineForm
                    label={`Load an order onto ${runTitle(entry)}`}
                    submitLabel="Load order"
                    onSubmit={() => void onLoadOrder(entry.id)}
                    onCancel={() => setLoadingInto("")}
                    className="mb-4 max-w-md bg-canvas shadow-none"
                  >
                    <Field label="Order number" hint="It must be confirmed, and packed before the run leaves.">
                      <Input
                        value={orderNumber}
                        onChange={(event) => setOrderNumber(event.target.value)}
                        placeholder="KF-20260915-00042"
                        autoComplete="off"
                        className="font-code"
                      />
                    </Field>
                    <ActionMessage notice={notice} at={`load-${entry.id}`} />
                  </InlineForm>
                )}

                {ordered.length === 0 ? (
                  <p className="text-small text-body">
                    Nothing loaded yet. Confirmed orders can go on a run; all must be packed before it leaves.
                  </p>
                ) : (
                  <ol className="divide-y divide-border rounded-input border border-border">
                    {ordered.map((stop, index) => (
                      <li key={stop.id} className="flex flex-wrap items-center gap-3 px-3 py-2 text-small">
                        <span className="w-6 shrink-0 text-center text-body">{index + 1}</span>
                        <div className="min-w-48 flex-1">
                          <p className="font-medium text-ink">
                            <span className="font-code">{stop.order_number}</span>
                            <span className="ml-2 font-normal text-body">{stop.recipient_name}</span>
                          </p>
                          <p className="truncate text-caption text-body">
                            {stop.address} · {stop.phone}
                          </p>
                          {stop.status === "FAILED" && (
                            // Not cancelled: the goods came back and the order
                            // is still owed. It needs rebooking onto a new run.
                            <p className="mt-0.5 text-caption text-tone-danger">
                              Attempted: {stop.failure_reason} — needs rebooking
                            </p>
                          )}
                          {stop.status === "DELIVERED" && (
                            <p className="mt-0.5 text-caption text-tone-success">
                              Received by {stop.received_by}
                            </p>
                          )}
                        </div>
                        <StatusPill status={stop.status} />

                        {entry.status === "PLANNED" && (
                          <div className="flex gap-1">
                            <IconButton
                              icon={ArrowUp}
                              label={`Move ${stop.order_number} earlier`}
                              disabled={index === 0}
                              onClick={() => void move(entry, index, -1)}
                              className="border border-control text-ink"
                            />
                            <IconButton
                              icon={ArrowDown}
                              label={`Move ${stop.order_number} later`}
                              disabled={index === ordered.length - 1}
                              onClick={() => void move(entry, index, 1)}
                              className="border border-control text-ink"
                            />
                            <IconButton
                              icon={X}
                              label={`Take ${stop.order_number} off the run`}
                              onClick={() => setTakingOff({ run: entry, stop })}
                              className="border border-control text-ink"
                            />
                          </div>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            );
          })
        )}

        <ActionMessage notice={notice} at="drivers" />
        <DriversPanel
          drivers={drivers}
          canManage={managesDrivers}
          onChanged={(text) => {
            setNotice({ at: "drivers", tone: "success", text });
            void load();
          }}
        />
      </div>

      <ConfirmDialog
        open={cancelling !== null}
        title="Cancel this run?"
        description={cancelling ? cancelDescription(cancelling) : ""}
        confirmLabel="Cancel run"
        cancelLabel="Keep it"
        destructive
        busy={busy}
        onConfirm={() => cancelling && void onCancelRun(cancelling)}
        onCancel={() => setCancelling(null)}
      />
      <ConfirmDialog
        open={takingOff !== null}
        title="Take this order off the run?"
        description={
          takingOff
            ? `${takingOff.stop.order_number} (${takingOff.stop.recipient_name}) comes off ${runTitle(takingOff.run)}. It keeps its status and can go on another run.`
            : ""
        }
        confirmLabel="Take it off"
        cancelLabel="Keep it"
        busy={busy}
        onConfirm={() => takingOff && void onTakeOff(takingOff)}
        onCancel={() => setTakingOff(null)}
      />
    </DataScreen>
  );
}

/** What cancelling does to this run, in its own numbers. */
function cancelDescription(target: DeliveryRun): string {
  const count = target.stops.length;
  const orders =
    count === 0
      ? "Nothing is loaded on it."
      : `${count} order${count === 1 ? " comes" : "s come"} off it and can go on another run.`;
  return `${runTitle(target)} will not go out. ${orders}`;
}

/** The active drivers, with "No driver yet" as the empty choice. */
function DriverSelect({
  drivers,
  value,
  onChange,
}: {
  drivers: Driver[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onChange={(event) => onChange(event.target.value)} className="text-small">
      <option value="">No driver yet</option>
      {drivers
        .filter((entry) => entry.is_active || entry.id === value)
        .map((entry) => (
          <option key={entry.id} value={entry.id}>
            {entry.full_name}
            {entry.vehicle_registration ? ` — ${entry.vehicle_registration}` : ""}
          </option>
        ))}
    </Select>
  );
}

/** Today, in the `yyyy-mm-dd` an `<input type="date">` expects. */
function today(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}
