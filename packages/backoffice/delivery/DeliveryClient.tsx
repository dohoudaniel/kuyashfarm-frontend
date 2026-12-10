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
 */

import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, RefreshCw, Truck } from "lucide-react";

import { ApiError } from "@kuyash/api/client";
import {
  addStop,
  createDriver,
  listDrivers,
  listRuns,
  planRun,
  reorderStops,
  startRun,
  type DeliveryRun,
  type Driver,
} from "@kuyash/api/admin";
import { DataScreen, StatusPill } from "../parts/DataScreen";
import { Button } from "@kuyash/ui/Button";
import { IconButton } from "@kuyash/ui/IconButton";
import { EmptyState } from "@kuyash/ui/EmptyState";
import { Field, Input, Select } from "@kuyash/ui/Field";
import { validatePersonName, validatePhone } from "@kuyash/site-kit/lib/validation";
import { InlineForm } from "../parts/InlineForm";
import { useAuth } from "@kuyash/auth/AuthContext";
import { holds } from "@kuyash/auth/abilities";

const NO_DRIVER = { name: "", phone: "", registration: "" };

export default function DeliveryClient() {
  // Staff see drivers and plan runs; only an administrator adds a driver
  // (spec 24, decision 4). The API refuses it regardless.
  const { user } = useAuth();
  const managesDrivers = holds(user, "drivers.manage");
  const [runs, setRuns] = useState<DeliveryRun[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [newRun, setNewRun] = useState({ driver: "", scheduled_for: today() });

  // The add-driver form, open or not, and what is typed in it.
  const [addingDriver, setAddingDriver] = useState(false);
  const [driver, setDriver] = useState(NO_DRIVER);
  const [driverErrors, setDriverErrors] = useState<{ name?: string; phone?: string }>({});

  // The run whose load-an-order form is open, and the order number typed.
  const [loadingInto, setLoadingInto] = useState("");
  const [orderNumber, setOrderNumber] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [fetchedRuns, fetchedDrivers] = await Promise.all([listRuns(), listDrivers()]);
      setRuns(fetchedRuns);
      setDrivers(fetchedDrivers);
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

  async function run<T>(action: () => Promise<T>, success: string) {
    setMessage("");
    try {
      await action();
      setMessage(success);
      void load();
    } catch (caught) {
      // The server owns every rule here — not packed yet, already on a run,
      // nothing loaded — so its refusal is the explanation worth showing.
      setError(caught instanceof ApiError ? caught.message : "That did not work.");
    }
  }

  function openDriverForm() {
    setDriver(NO_DRIVER);
    setDriverErrors({});
    setAddingDriver(true);
  }

  async function onAddDriver() {
    // Name and phone are required and checked as before; the registration
    // is optional and sent empty when left blank.
    const { name, phone, registration } = driver;
    const problems = { name: validatePersonName(name), phone: validatePhone(phone) };
    if (problems.name || problems.phone) {
      setDriverErrors(problems);
      return;
    }

    setAddingDriver(false);
    await run(
      () => createDriver({ full_name: name, phone, vehicle_registration: registration }),
      `${name} added to the fleet.`,
    );
  }

  function openLoadForm(runId: string) {
    setOrderNumber("");
    setLoadingInto(runId);
  }

  function onLoadOrder(runId: string) {
    const number = orderNumber.trim();
    if (!number) return;
    setLoadingInto("");
    void run(() => addStop(runId, number), `${number} loaded.`);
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
    );
  }

  return (
    <DataScreen
      title="Delivery"
      description="One van, one day, several stops. The route order is the driving order."
      loading={loading}
      error={error}
      message={message}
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
          </InlineForm>
        )}

        <section className="rounded-card bg-white p-5 shadow-card">
          <h2 className="mb-3 text-base font-semibold text-ink">Plan a run</h2>

          {drivers.length === 0 ? (
            <p className="text-small text-body">
              {managesDrivers
                ? "No drivers yet. Add one before planning a run."
                : "No drivers yet. An administrator adds drivers."}
            </p>
          ) : (
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Driver" id="run-driver" className="min-w-56">
                <Select
                  value={newRun.driver}
                  onChange={(event) => setNewRun({ ...newRun, driver: event.target.value })}
                  className="text-small"
                >
                  <option value="">Choose a driver</option>
                  {drivers
                    .filter((entry) => entry.is_active)
                    .map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.full_name}
                        {entry.vehicle_registration ? ` — ${entry.vehicle_registration}` : ""}
                      </option>
                    ))}
                </Select>
              </Field>
              <Field label="Date" id="run-date">
                <Input
                  type="date"
                  value={newRun.scheduled_for}
                  onChange={(event) => setNewRun({ ...newRun, scheduled_for: event.target.value })}
                  className="text-small"
                />
              </Field>
              <Button
                size="sm"
                disabled={!newRun.driver}
                onClick={() =>
                  void run(
                    () => planRun({ driver: newRun.driver, scheduled_for: newRun.scheduled_for }),
                    "Run planned. Load it with orders that are packed.",
                  )
                }
              >
                Plan run
              </Button>
            </div>
          )}
        </section>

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
                      {entry.driver_name}
                      <StatusPill status={entry.status} />
                    </h2>
                    <p className="mt-0.5 text-caption text-body">
                      {new Date(entry.scheduled_for).toLocaleDateString("en-NG", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      })}{" "}
                      · {entry.stop_count} stop{entry.stop_count === 1 ? "" : "s"}
                    </p>
                  </div>

                  {entry.status === "PLANNED" && (
                    <div className="flex flex-wrap gap-2">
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
                        disabled={ordered.length === 0}
                        onClick={() =>
                          void run(() => startRun(entry.id), "The van has left. Orders are shipped.")
                        }
                      >
                        Start run
                      </Button>
                    </div>
                  )}
                </header>

                {loadingInto === entry.id && (
                  <InlineForm
                    label={`Load an order onto ${entry.driver_name}'s run`}
                    submitLabel="Load order"
                    onSubmit={() => onLoadOrder(entry.id)}
                    onCancel={() => setLoadingInto("")}
                    className="mb-4 max-w-md bg-canvas shadow-none"
                  >
                    <Field label="Order number" hint="It must be packed.">
                      <Input
                        value={orderNumber}
                        onChange={(event) => setOrderNumber(event.target.value)}
                        placeholder="KF-20260915-00042"
                        autoComplete="off"
                        className="font-code"
                      />
                    </Field>
                  </InlineForm>
                )}

                {ordered.length === 0 ? (
                  <p className="text-small text-body">
                    Nothing loaded yet. Only packed orders can go on a van.
                  </p>
                ) : (
                  <ol className="divide-y divide-border rounded-input border border-border">
                    {ordered.map((stop, index) => (
                      <li key={stop.id} className="flex flex-wrap items-center gap-3 px-3 py-2 text-small">
                        <span className="w-6 shrink-0 text-center text-body">{index + 1}</span>
                        <div className="min-w-0 flex-1">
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
      </div>
    </DataScreen>
  );
}

/** Today, in the `yyyy-mm-dd` an `<input type="date">` expects. */
function today(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}
