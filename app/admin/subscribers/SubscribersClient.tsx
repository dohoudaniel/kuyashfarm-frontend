"use client";

/**
 * The mailing list.
 *
 * Read-only, and there is deliberately no "add subscriber" button. Every row
 * is meant to be evidence that the owner of a mailbox opened a confirmation
 * link; a form that lets staff type an address in as subscribed destroys that
 * quietly, and the damage only appears later as a spam complaint — by which
 * point the sending domain, shared with every order receipt, is affected.
 *
 * PENDING rows are the interesting ones: somebody asked and never confirmed.
 * They are not on the list and must not be mailed.
 */

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Search } from "lucide-react";

import { ApiError } from "@/lib/api/client";
import { listSubscribers, type Subscriber } from "@/lib/api/admin";
import { AdminTable } from "@/components/admin/AdminTable";
import { DataScreen, StatusPill } from "@/components/admin/DataScreen";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Field";

export default function SubscribersClient() {
  const [rows, setRows] = useState<Subscriber[]>([]);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await listSubscribers({
        status: status || undefined,
        search: search.trim() || undefined,
      });
      setRows(page.results);
      setError("");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load subscribers.");
    } finally {
      setLoading(false);
    }
  }, [status, search]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 300);
    return () => clearTimeout(timer);
  }, [load]);

  const confirmed = rows.filter((row) => row.status === "SUBSCRIBED").length;

  return (
    <DataScreen
      title="Newsletter"
      description="Double opt-in: an address counts only once its owner has opened the confirmation link."
      loading={loading}
      error={error}
      empty={rows.length === 0}
      emptyMessage="Nobody has signed up yet."
      toolbar={
        <>
          <div className="w-72 max-w-full">
            <Input
              type="search"
              icon={Search}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by email address, e.g. adaeze@gmail.com"
              aria-label="Search subscribers"
              className="text-small"
            />
          </div>
          <div className="min-w-44">
            <Select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              aria-label="Filter by status"
              className="text-small"
            >
              <option value="">All</option>
              <option value="SUBSCRIBED">Subscribed</option>
              <option value="PENDING">Awaiting confirmation</option>
              <option value="UNSUBSCRIBED">Unsubscribed</option>
            </Select>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void load()}>
            <RefreshCw aria-hidden className="h-4 w-4" /> Refresh
          </Button>
        </>
      }
    >
      <>
        <p className="mb-3 text-small text-body">
          <strong className="font-semibold text-ink">{confirmed}</strong> confirmed of {rows.length} shown.
        </p>
        <AdminTable
          label="Subscribers"
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            { key: "email", header: "Email", cell: (row) => row.email },
            { key: "status", header: "Status", cell: (row) => <StatusPill status={row.status} /> },
            { key: "source", header: "Signed up via", className: "text-body", cell: (row) => row.source || "—" },
            {
              key: "confirmed",
              header: "Confirmed",
              className: "text-body",
              cell: (row) =>
                row.confirmed_at ? new Date(row.confirmed_at).toLocaleDateString("en-NG") : "Not yet",
            },
          ]}
        />
      </>
    </DataScreen>
  );
}
