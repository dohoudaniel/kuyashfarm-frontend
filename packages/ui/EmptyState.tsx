/**
 * What a list shows when it has nothing in it (DS-5): an icon, one sentence
 * saying what is empty, and a next step as a link or an action.
 */

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Inbox } from "lucide-react";

import { Button } from "./Button";
import { cx } from "./cx";

export type EmptyStateAction = { label: string; href: string } | { label: string; onClick: () => void };

export interface EmptyStateProps {
  /** One sentence: what is empty. */
  title: string;
  description?: ReactNode;
  icon?: LucideIcon;
  action?: EmptyStateAction;
  surface?: "white" | "cream";
  className?: string;
}

export function EmptyState({ title, description, icon: Icon = Inbox, action, surface = "white", className }: EmptyStateProps) {
  return (
    <div
      className={cx(
        "flex flex-col items-center rounded-card border border-dashed border-control px-6 py-12 text-center",
        surface === "cream" ? "bg-cream" : "bg-white",
        className,
      )}
    >
      <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-pill bg-tone-neutral-bg text-tone-neutral">
        <Icon className="h-6 w-6" aria-hidden />
      </span>
      <p className="text-lead font-semibold text-ink">{title}</p>
      {description && <p className="mt-2 max-w-md text-base text-body">{description}</p>}
      {action && (
        <div className="mt-6">
          {"href" in action ? (
            <Button href={action.href} variant="secondary">
              {action.label}
            </Button>
          ) : (
            <Button onClick={action.onClick} variant="secondary">
              {action.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
