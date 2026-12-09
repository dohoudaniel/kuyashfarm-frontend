"use client";

/**
 * The interactive specimens on /design-system (DS-6): the confirm dialog,
 * toasts and an empty state with an action. Nothing here talks to the API.
 */

import { useRef, useState } from "react";
import { SearchX } from "lucide-react";

import {
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  FileInput,
  Input,
  Toast,
  showToast,
  Tabs,
  tabPanelProps,
  type ToastTone,
} from "@/components/ui";

const TONES: ToastTone[] = ["success", "info", "warning", "error"];

export function DialogDemo() {
  const [open, setOpen] = useState<"plain" | "destructive" | null>(null);
  const [outcome, setOutcome] = useState("");

  return (
    <div className="rounded-card border border-border bg-cream p-6">
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={() => setOpen("plain")}>
          Open a confirm dialog
        </Button>
        <Button variant="destructive" onClick={() => setOpen("destructive")}>
          Open a destructive dialog
        </Button>
      </div>
      <p className="mt-3 text-small text-body" aria-live="polite">
        {outcome}
      </p>
      <ConfirmDialog
        open={open === "plain"}
        title="Mark this order as packed?"
        description="The customer is told their order is on its way to dispatch."
        confirmLabel="Mark as packed"
        onConfirm={() => {
          setOutcome("Confirmed: marked as packed.");
          setOpen(null);
        }}
        onCancel={() => {
          setOutcome("Cancelled.");
          setOpen(null);
        }}
      />
      <ConfirmDialog
        open={open === "destructive"}
        title="Delete Brown eggs?"
        description="The product leaves the shop and cannot be restored."
        confirmLabel="Delete product"
        destructive
        onConfirm={() => {
          setOutcome("Confirmed: deleted (nothing was deleted; this is a specimen).");
          setOpen(null);
        }}
        onCancel={() => {
          setOutcome("Cancelled.");
          setOpen(null);
        }}
      />
    </div>
  );
}

export function ToastDemo() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3">
        {TONES.map((tone) => (
          <Button
            key={tone}
            variant="secondary"
            size="sm"
            onClick={() =>
              showToast({
                tone,
                title: `A ${tone} toast`,
                message: "It goes by itself after five seconds.",
                action: tone === "success" ? { label: "View cart", href: "/cart" } : undefined,
              })
            }
          >
            Raise {tone}
          </Button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {TONES.map((tone) => (
          <Toast
            key={tone}
            tone={tone}
            title={tone === "success" ? "Added to cart" : `A ${tone} toast`}
            message="Specimen; this one stays."
            action={tone === "success" ? { label: "View cart", href: "/cart" } : undefined}
            duration={0}
            onDismiss={() => {}}
          />
        ))}
      </div>
    </div>
  );
}

export function EmptyStateActionDemo({ surface }: { surface: "white" | "cream" }) {
  const [cleared, setCleared] = useState(false);
  return (
    <EmptyState
      icon={SearchX}
      surface={surface}
      title={cleared ? "Filters cleared." : "No products match these filters."}
      action={{ label: "Clear filters", onClick: () => setCleared(true) }}
    />
  );
}

/** An Input handed a ref, the way the stocktake form focuses its field (BF-4). */
export function InputRefDemo() {
  const field = useRef<HTMLInputElement>(null);

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-card border border-border bg-white p-6">
      <Field label="Counted how many?" className="min-w-48 flex-1">
        <Input ref={field} name="specimen-count" inputMode="numeric" defaultValue="" />
      </Field>
      <Button variant="secondary" size="sm" onClick={() => field.current?.focus()}>
        Focus the field
      </Button>
    </div>
  );
}

/** FileInput: a labelled button, the chosen name beside it, and while uploading (BF-4). */
export function FileInputDemo() {
  return (
    <div className="space-y-4 rounded-card border border-border bg-white p-6">
      <div>
        <label htmlFor="specimen-file" className="mb-2 block text-small font-medium text-ink">
          Cover photograph
        </label>
        <FileInput id="specimen-file" buttonLabel="Choose a photograph" accept="image/jpeg,image/png" onChange={() => {}} />
      </div>
      <FileInput buttonLabel="Uploading…" variant="primary" loading showName={false} onChange={() => {}} />
    </div>
  );
}

const SPECIMEN_TABS = [
  { id: "all", label: "All" },
  { id: "preparing", label: "Being prepared" },
  { id: "delivered", label: "Delivered" },
] as const;

/** Tabs, as the order history uses them: arrow keys, Home and End (BF-4). */
export function TabsDemo() {
  const [tab, setTab] = useState<(typeof SPECIMEN_TABS)[number]["id"]>("all");

  return (
    <div className="rounded-card border border-border bg-white p-6">
      <Tabs
        items={SPECIMEN_TABS}
        value={tab}
        onChange={setTab}
        idPrefix="specimen-tabs"
        label="Specimen order status"
        className="flex flex-wrap gap-2"
      />
      <div {...tabPanelProps("specimen-tabs", tab)} className="mt-4 text-small text-body">
        The orders that are {SPECIMEN_TABS.find((entry) => entry.id === tab)!.label.toLowerCase()}.
      </div>
    </div>
  );
}
