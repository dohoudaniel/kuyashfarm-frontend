/**
 * Every order, payment, application, project and academy booking status,
 * mapped to a status tone (DS-5).
 *
 * One map, shared by the shop (order history, order detail) and the back
 * office (step 6), so a status reads the same colour everywhere. `satisfies`
 * makes a status added to the API types fail tsc until it is placed here.
 */

import type { RegistrationStatus } from "@kuyash/api/academy";
import type { ApplicationStatus } from "@kuyash/api/applications";
import type { ProjectStatus } from "@kuyash/api/showcase";
import type { OrderStatus, PaymentStatus, StockStatus } from "@kuyash/api/types";

import type { Tone } from "./tones";

/**
 * Whether a blog post, programme or other content is on the site. The API
 * sends a boolean (`is_published`); `publishedStatus` turns it into this.
 */
export type PublishedStatus = "DRAFT" | "PUBLISHED";

export function publishedStatus(isPublished: boolean | undefined): PublishedStatus {
  return isPublished ? "PUBLISHED" : "DRAFT";
}

export const STATUS_TONES = {
  order: {
    PENDING: "warning",
    CONFIRMED: "info",
    PROCESSING: "info",
    PACKED: "info",
    SHIPPED: "info",
    DELIVERED: "success",
    CANCELLED: "danger",
    REFUNDED: "neutral",
  } satisfies Record<OrderStatus, Tone>,
  payment: {
    UNPAID: "warning",
    AUTHORIZED: "info",
    PAID: "success",
    PARTIALLY_REFUNDED: "neutral",
    REFUND_PENDING: "warning",
    REFUNDED: "neutral",
    FAILED: "danger",
  } satisfies Record<PaymentStatus, Tone>,
  application: {
    PENDING: "warning",
    UNDER_REVIEW: "info",
    APPROVED: "success",
    REJECTED: "danger",
    WITHDRAWN: "neutral",
  } satisfies Record<ApplicationStatus, Tone>,
  // Where a project stands (SP-8). Only an open one is a success; building is
  // the stage most likely to slip, so it reads as a caution.
  project: {
    PLANNING: "neutral",
    DESIGN: "info",
    BUILDING: "warning",
    OPEN: "success",
  } satisfies Record<ProjectStatus, Tone>,
  // An academy booking (AB-5). A held seat waits on payment; a booking that
  // was attended or missed is over, so neither is a success or a failure.
  registration: {
    PENDING_PAYMENT: "warning",
    CONFIRMED: "success",
    CANCELLED: "danger",
    ATTENDED: "neutral",
    NO_SHOW: "neutral",
  } satisfies Record<RegistrationStatus, Tone>,
  // Back office (BO-2). A draft is not a problem, only not yet visible.
  published: {
    DRAFT: "neutral",
    PUBLISHED: "success",
  } satisfies Record<PublishedStatus, Tone>,
  // The storefront's StockBadge tones, in the back office's shorter words.
  stock: {
    IN_STOCK: "success",
    LOW_STOCK: "warning",
    OUT_OF_STOCK: "danger",
  } satisfies Record<StockStatus, Tone>,
} as const;

/**
 * Words for a status where the humanised API value would mislead: a booking
 * "pending payment" is a seat held while the payment is awaited.
 */
export const STATUS_LABELS: { [K in StatusKind]?: Partial<Record<StatusByKind[K], string>> } = {
  registration: {
    PENDING_PAYMENT: "Awaiting payment",
    NO_SHOW: "Missed",
  },
  stock: {
    LOW_STOCK: "Low",
    OUT_OF_STOCK: "Out",
  },
};

export type StatusKind = keyof typeof STATUS_TONES;

export interface StatusByKind {
  order: OrderStatus;
  payment: PaymentStatus;
  application: ApplicationStatus;
  project: ProjectStatus;
  registration: RegistrationStatus;
  published: PublishedStatus;
  stock: StockStatus;
}

/** The tone for a status; neutral for one the map does not know yet. */
export function statusTone<K extends StatusKind>(kind: K, status: StatusByKind[K]): Tone {
  return (STATUS_TONES[kind] as Record<string, Tone>)[status] ?? "neutral";
}

/** The words for a status of a kind: its `STATUS_LABELS` entry, or the status humanised. */
export function statusText<K extends StatusKind>(kind: K, status: StatusByKind[K]): string {
  return (STATUS_LABELS[kind] as Record<string, string> | undefined)?.[status] ?? statusLabel(status);
}

/** `UNDER_REVIEW` becomes "Under review". */
export function statusLabel(status: string): string {
  const words = status.toLowerCase().replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
