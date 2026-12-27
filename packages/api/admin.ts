/**
 * The back-office API.
 *
 * PRD §13 Q4 is answered: a React back office, not Django Admin. Django Admin
 * is now off in production — it reaches the same tables through a different
 * door, with its own session cookie, its own CSRF surface and a login form
 * DRF's throttles never see.
 *
 * Everything here goes through the same `apiClient` as the storefront, so the
 * back office inherits the memory-held access token, the single-flight refresh
 * and the trailing-slash normalisation rather than reimplementing them badly.
 *
 * **Never call these from a Server Component.** `apiClient` holds its token in
 * module scope, which is shared across concurrent requests on the server — a
 * staff token would leak between visitors. Every admin screen is a Client
 * Component for exactly this reason.
 */

import { withFile } from "./photo-upload";
import type { BlogDoc, ImageInfo } from "./blog-content";
import { apiClient } from "./client";
import type { components } from "./schema";
import type { ProjectStatus, ShowcaseKind } from "./showcase";
import type { AccountType, Paginated, Role } from "./types";

// ─────────────────────────────────────────────────────────────────────────────
// Product photography
// ─────────────────────────────────────────────────────────────────────────────

export interface ProductImage {
  id: string;
  image: string;
  alt_text: string;
  sort_order: number;
  is_primary: boolean;
}

export function listProductImages(slug: string): Promise<ProductImage[]> {
  return apiClient.get<ProductImage[]>(`/staff/products/${slug}/images/`);
}

/**
 * Upload one photograph.
 *
 * `FormData`, not JSON — the file has to travel as multipart. `postForm` omits
 * the JSON content-type header so the browser can set the multipart boundary
 * itself; setting it by hand produces a body the server cannot parse, and the
 * error looks like a validation failure rather than a transport one.
 *
 * The first image uploaded becomes the primary one server-side, so a single
 * upload is enough to fill the product card.
 */
export function uploadProductImage(
  slug: string,
  file: File,
  options: { altText?: string; makePrimary?: boolean } = {},
): Promise<ProductImage> {
  const form = new FormData();
  form.append("file", file);
  if (options.altText) form.append("alt_text", options.altText);
  if (options.makePrimary) form.append("make_primary", "true");

  return apiClient.postForm<ProductImage>(`/staff/products/${slug}/images/`, form);
}

/** Choose the photograph that appears on the card and in search results. */
export function setPrimaryImage(slug: string, imageId: string): Promise<ProductImage> {
  return apiClient.post<ProductImage>(`/staff/products/${slug}/images/${imageId}/`);
}

/** Delete one. The server promotes the next image if this was the primary. */
export function deleteProductImage(slug: string, imageId: string): Promise<null> {
  return apiClient.delete<null>(`/staff/products/${slug}/images/${imageId}/`);
}

// ─────────────────────────────────────────────────────────────────────────────
// Inventory
// ─────────────────────────────────────────────────────────────────────────────

/**
 * One row of `GET /staff/inventory/` (schema `Inventory`). It is keyed by
 * `id`: there is no `product` field. `product_slug` addresses the product in
 * restock, adjust and the ledger.
 */
export interface InventoryRow {
  id: string;
  product_name: string;
  product_slug: string;
  sku: string;
  quantity_on_hand: number;
  quantity_reserved: number;
  quantity_available: number;
  low_stock_threshold: number;
  stock_status: string;
}

export function listInventory(params?: {
  search?: string;
  low_stock?: boolean;
  page?: number;
}): Promise<Paginated<InventoryRow>> {
  const query = new URLSearchParams();
  if (params?.search) query.set("search", params.search);
  if (params?.low_stock) query.set("low_stock", "true");
  if (params?.page && params.page > 1) query.set("page", String(params.page));

  const suffix = query.toString() ? `?${query}` : "";
  return apiClient.get<Paginated<InventoryRow>>(`/staff/inventory/${suffix}`);
}

/** One entry in the append-only stock ledger (`StockMovement`). */
export interface StockMovement {
  id: string;
  product_name: string;
  movement_type: "RESTOCK" | "SALE" | "RESERVATION" | "RELEASE" | "ADJUSTMENT" | "RETURN";
  quantity_delta: number;
  quantity_before: number;
  quantity_after: number;
  reference_type: string;
  performed_by_email: string;
  notes: string;
  created_at: string;
}

/** A product's ledger, newest first (`GET staff/ledger/?product=`). */
export function listLedger(params: { product: string; page?: number }): Promise<Paginated<StockMovement>> {
  const query = new URLSearchParams({ product: params.product, page: String(params.page ?? 1) });
  return apiClient.get<Paginated<StockMovement>>(`/staff/ledger/?${query}`);
}

export interface LedgerCheck {
  ledger_total: number;
  quantity_on_hand: number;
  reconciles: boolean;
}

/** Does the sum of the ledger equal the count on hand? */
export function checkLedger(slug: string): Promise<LedgerCheck> {
  return apiClient.get<LedgerCheck>(`/staff/inventory/${slug}/ledger-check/`);
}

/**
 * Add stock, recording why.
 *
 * Goes through the ledger — `quantity_on_hand` is never written directly, so
 * every movement stays explainable after the fact. `key` names the delivery:
 * sent again with the same one, it counts once (A4 FE-15).
 */
export function restock(slug: string, quantity: number, notes: string, key: string): Promise<InventoryRow> {
  return apiClient.post<InventoryRow>(
    `/staff/inventory/${slug}/restock/`,
    { quantity, notes },
    { headers: { "Idempotency-Key": key } },
  );
}

/**
 * Correct a count to an absolute figure — a stocktake, not a delivery.
 *
 * `seen` is the count on the clerk's screen. If units were sold since, saving
 * would put them back, so the API refuses with a 409 (A4 BIZ-25).
 */
export function adjustStock(
  slug: string,
  newQuantity: number,
  seen: number,
  notes: string,
): Promise<InventoryRow> {
  return apiClient.post<InventoryRow>(`/staff/inventory/${slug}/adjust/`, {
    new_quantity: newQuantity,
    expected_quantity: seen,
    notes,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Orders
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Mirrors `StaffOrderSerializer` exactly, checked against the running API.
 *
 * Two fields were previously guessed and both were wrong: `created_at` (it is
 * `placed_at`) and `customer_email`, which the list does not return at all —
 * so the screen rendered "Invalid Date" and a blank customer column. Neither
 * threw, which is how they survived: TypeScript checks the shape it is told
 * about, and it was told the wrong one.
 */
export interface StaffOrder {
  id: string;
  order_number: string;
  status: string;
  payment_status: string;
  /** How the customer chose to pay: `PAYSTACK` or `COD` (spec 18 CD-1). */
  payment_method: string;
  currency: string;
  grand_total: string;
  item_count: number;
  placed_at: string;
  /** An unpaid Paystack order whose latest attempt failed (SA-8a.5). */
  payment_failed: boolean;
  email: string;
  /** Who it is going to, else the account's name, else the email (SA-8a.4). */
  customer_name: string;
  /** The buyer's account type; null for a guest order. */
  account_type: string | null;
  city: string;
  /** The run the order is on, or was last on; null if never loaded. */
  delivery: OrderDelivery | null;
}

/** An order's place on a delivery run (SA-8a.2). */
export interface OrderDelivery {
  run_id: string;
  run_name: string;
  scheduled_for: string;
  departs_at: string | null;
  run_status: string;
  driver_name: string | null;
  sequence: number;
  /** The stop's state: PENDING, DELIVERED or FAILED. */
  status: string;
  delivered_at: string | null;
}

/** The orders list's filters (SA-8a.4). `status` takes several, comma-separated. */
export interface StaffOrderFilters {
  status?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  paymentFailed?: boolean;
  /** Unpaid cash orders that are out or delivered: cash still owed (CD-3). */
  cashDue?: boolean;
  /** `yyyy-mm-dd`, the day it was placed. */
  placedOn?: string;
  city?: string;
  search?: string;
  ordering?: string;
  page?: number;
  pageSize?: number;
}

function orderQuery(params?: StaffOrderFilters): string {
  const query = new URLSearchParams();
  if (params?.status) query.set("status", params.status);
  if (params?.paymentStatus) query.set("payment_status", params.paymentStatus);
  if (params?.paymentMethod) query.set("payment_method", params.paymentMethod);
  if (params?.paymentFailed) query.set("payment_failed", "true");
  if (params?.cashDue) query.set("cash_due", "true");
  if (params?.placedOn) query.set("placed_on", params.placedOn);
  if (params?.city) query.set("city", params.city);
  if (params?.search) query.set("search", params.search);
  if (params?.ordering) query.set("ordering", params.ordering);
  if (params?.page) query.set("page", String(params.page));
  if (params?.pageSize) query.set("page_size", String(params.pageSize));
  return query.toString() ? `?${query}` : "";
}

export function listStaffOrders(params?: StaffOrderFilters): Promise<Paginated<StaffOrder>> {
  return apiClient.get<Paginated<StaffOrder>>(`/staff/orders/${orderQuery(params)}`);
}

/** How many orders each tab holds. The status filter is ignored: the tabs are statuses. */
export interface OrderCounts {
  total: number;
  by_status: Record<string, number>;
  payment_failed: number;
}

export function getOrderCounts(params?: Omit<StaffOrderFilters, "status" | "page" | "pageSize" | "ordering">): Promise<OrderCounts> {
  return apiClient.get<OrderCounts>(`/staff/orders/counts/${orderQuery(params)}`);
}

/**
 * Cash for a cash-on-delivery order reached the farm some other way.
 *
 * The full total only; the server refuses any other amount, and any order
 * that is not an unpaid cash order (spec 18 CD-3). Audited server-side.
 */
export function recordCash(orderNumber: string, amount: string): Promise<unknown> {
  return apiClient.post(`/staff/orders/${orderNumber}/record-cash/`, { amount });
}

/**
 * A cash order the customer refused at the door (A4 BIZ-5): cancelled, and
 * its goods put back on sale or counted as lost. The server refuses any order
 * that is not an unpaid cash order on its way. Audited server-side.
 */
export function recordRefusedDelivery(
  orderNumber: string,
  input: { reason: string; goods_returned: boolean },
): Promise<unknown> {
  return apiClient.post(`/staff/orders/${orderNumber}/refused-delivery/`, input);
}

/** Where the order goes, as checkout saved it. */
export interface OrderAddress {
  recipient_name?: string;
  street?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  country?: string;
  phone?: string;
}

/** One order in full, for its back-office page (SA-8c). */
export type StaffOrderDetail = Omit<
  components["schemas"]["StaffOrderDetail"],
  "shipping_address" | "billing_address" | "delivery" | "customer"
> & {
  shipping_address: OrderAddress | null;
  billing_address: OrderAddress | null;
  delivery: OrderDelivery | null;
  /** Null without `customers.view`, and for a guest order (SA-8a.6). */
  customer: OrderCustomer | null;
};

export type OrderCustomer = components["schemas"]["OrderCustomer"];

export function getStaffOrder(orderNumber: string): Promise<StaffOrderDetail> {
  return apiClient.get<StaffOrderDetail>(`/staff/orders/${encodeURIComponent(orderNumber)}/`);
}

/**
 * Move an order along.
 *
 * The server refuses transitions the state machine forbids, so an invalid one
 * is a 400 rather than a corrupt order — the client does not need to know the
 * machine, only to show the refusal.
 */
export function setOrderStatus(
  orderNumber: string,
  status: string,
  note = "",
): Promise<Record<string, unknown>> {
  return apiClient.post(`/staff/orders/${orderNumber}/status/`, { status, note });
}

export interface RefundInput {
  /**
   * Omit for the full remaining balance.
   *
   * A decimal string, like every other money value crossing this boundary.
   * Typing it as `number` here would invite `Number(total)` at the call site,
   * and a refund is the last place to discover binary floating point.
   */
  amount?: string;
  reason: string;
  /** Only true when the goods physically came back. */
  return_stock?: boolean;
  /** Names this refund. The same key again is the same refund, sent once (A4 PAY-14). */
  key: string;
}

/**
 * Email the customer their order confirmation again, to the address on the
 * order (A4 OPS-13). 400 before it is confirmed, or within a minute of the last.
 */
export function resendConfirmation(orderNumber: string): Promise<null> {
  return apiClient.post<null>(`/staff/orders/${orderNumber}/resend-confirmation/`);
}

export type ShipmentInput = {
  /** `YYYY-MM-DD`, or null when nobody gave a date. */
  estimated_delivery: string | null;
} & (
  | { carrier: string; tracking_number: string; tracking_url: string }
  /** The farm's own van: a driver to call, nothing to track (A4 UX-7). */
  | { own_van: true; driver_name: string; driver_phone: string }
);

/**
 * Record a despatch, by courier or on our own van (`POST staff/orders/{n}/shipment/`).
 *
 * Does not change the order's status: the API refuses SHIPPED until a
 * shipment exists, and moving to SHIPPED is a separate call that emails the
 * customer.
 */
export function recordShipment(orderNumber: string, input: ShipmentInput): Promise<Record<string, unknown>> {
  return apiClient.post(`/staff/orders/${orderNumber}/shipment/`, input);
}

/**
 * Send money back.
 *
 * **Administrator-only, and the API is what enforces it** — `StaffRefundView`
 * uses `IsAdmin`, not `IsStaff`, because this is the one operation that moves
 * money *out* of the business. Hiding the control from a warehouse hand is
 * courtesy; the permission class is the control.
 *
 * `reason` is mandatory server-side and recorded against the order, so every
 * refund names who authorised it and why. `return_stock` is separate from the
 * money on purpose: a customer refunded for a damaged crate is not a crate
 * coming back onto the shelf, and conflating the two silently invents stock.
 */
export function refundOrder(
  orderNumber: string,
  input: RefundInput,
): Promise<StaffOrderDetail> {
  return apiClient.post<StaffOrderDetail>(
    `/staff/orders/${orderNumber}/refund/`,
    {
      reason: input.reason,
      // Sent only when given. An explicit `null` and an absent key mean the same
      // thing to the serializer, but omitting it keeps the request honest about
      // what was actually asked for.
      ...(input.amount ? { amount: input.amount } : {}),
      return_stock: input.return_stock ?? false,
    },
    { headers: { "Idempotency-Key": input.key } },
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Applications
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The review queue's row, exactly as `StaffApplicationSerializer` sends it.
 *
 * Taken from the generated schema rather than written by hand: the hand-written
 * interface had `created_at` where the API sends `submitted_at`, and the screen
 * showed "Invalid Date" while every mocked test passed.
 */
export type StaffApplication = components["schemas"]["StaffApplication"];

export function listStaffApplications(params?: {
  status?: string;
  application_type?: string;
  /** 1-based; the API sends 20 a page (P8-F-13). */
  page?: number;
}): Promise<Paginated<StaffApplication>> {
  const query = new URLSearchParams();
  if (params?.status) query.set("status", params.status);
  if (params?.application_type) query.set("application_type", params.application_type);
  if (params?.page && params.page > 1) query.set("page", String(params.page));

  const suffix = query.toString() ? `?${query}` : "";
  return apiClient.get<Paginated<StaffApplication>>(`/staff/applications/${suffix}`);
}

/**
 * Save one of an applicant's documents (spec 18 AR-1). Staff only; every
 * opening is audited server-side. Fetched with the session, then saved under
 * the applicant's filename.
 */
export async function downloadApplicationDocument(
  applicationId: string,
  documentId: string,
  filename: string,
): Promise<void> {
  const blob = await apiClient.getBlob(
    `/staff/applications/${applicationId}/documents/${documentId}/`,
  );
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = filename || "document";
    document.body.append(link);
    link.click();
    link.remove();
  } finally {
    // After the click has handed the file over; revoking at once can cancel it.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/** Take ownership, so two reviewers do not work the same application. */
export function claimApplication(id: string): Promise<StaffApplication> {
  return apiClient.post<StaffApplication>(`/staff/applications/${id}/claim/`);
}

/**
 * Approve. The tier is computed server-side from the states covered — it is
 * never sent, and the applicant never chose it.
 *
 * `notes` are internal: the applicant never sees an approval note.
 */
export function approveApplication(id: string, notes = ""): Promise<StaffApplication> {
  const body: components["schemas"]["ReviewRequest"] = { notes };
  return apiClient.post<StaffApplication>(`/staff/applications/${id}/approve/`, body);
}

/**
 * Reject, with the reason the applicant is told.
 *
 * The API keeps one field for a rejection: `reason`, required. It is stored in
 * `review_notes`, emailed to the applicant and shown to them as
 * `decision_reason`, so it is written for them. There is no internal note on a
 * rejection; an earlier version asked for one and sent fields the API does not
 * read, so every rejection failed with a 400 (`tests/application-review.test.tsx`).
 */
export function rejectApplication(id: string, reason: string): Promise<StaffApplication> {
  const body: components["schemas"]["RejectRequest"] = { reason };
  return apiClient.post<StaffApplication>(`/staff/applications/${id}/reject/`, body);
}

// ─────────────────────────────────────────────────────────────────────────────
// Academy
// ─────────────────────────────────────────────────────────────────────────────

export interface StaffRegistration {
  id: string;
  reference: string;
  class_title: string;
  /** When the class starts. Attendance is accepted from that day (P8-F-10). */
  scheduled_date: string;
  full_name: string;
  email: string;
  phone: string;
  status: string;
  registered_at: string;
  /** Where a cancelled booking's money is; blank when none is owed back. */
  refund_status?: "" | "IN_PROGRESS" | "BY_HAND" | "REFUNDED";
}

export function listRegistrations(params?: {
  status?: string;
  /** Looks in the name, email, phone and reference. */
  search?: string;
  classSlug?: string;
  page?: number;
}): Promise<Paginated<StaffRegistration>> {
  const query = new URLSearchParams();
  if (params?.classSlug) query.set("class", params.classSlug);
  if (params?.page) query.set("page", String(params.page));
  if (params?.status) query.set("status", params.status);
  if (params?.search) query.set("search", params.search);

  const suffix = query.toString() ? `?${query}` : "";
  return apiClient.get<Paginated<StaffRegistration>>(`/staff/academy/registrations/${suffix}`);
}

/** How a class was paid at the farm (spec 18 AP-1). */
export type OfflinePayment = { method: "CASH" | "TRANSFER" | "POS"; reference: string };

/**
 * Mark someone present. A confirmed booking needs nothing else; an unpaid one
 * is accepted only with the payment taken at the gate, which records both at
 * once (AP-2).
 */
export function markAttended(
  reference: string,
  payment?: OfflinePayment,
): Promise<StaffRegistration> {
  return apiClient.post<StaffRegistration>(
    `/staff/academy/registrations/${reference}/attended/`,
    payment,
  );
}

/** A class paid at the farm: confirms a booking awaiting payment (AP-1). */
export function recordClassPayment(
  reference: string,
  payment: OfflinePayment,
): Promise<StaffRegistration> {
  return apiClient.post<StaffRegistration>(
    `/staff/academy/registrations/${reference}/record-payment/`,
    payment,
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Analytics
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Every analytics response carries `computed_at`, `cached` and
 * `stale_after_seconds`, because the figures are cached for sixty seconds and
 * a number with no age on it invites someone to refresh until it "updates".
 */
export interface AnalyticsEnvelope<T> {
  computed_at: string;
  cached: boolean;
  stale_after_seconds: number;
  data: T;
}

/**
 * `GET /staff/analytics/`, as `AnalyticsDashboardView._build` returns it.
 * Money is a decimal string; counts are numbers.
 */
export interface Dashboard {
  computed_at: string;
  cached: boolean;
  stale_after_seconds: number;
  overview: {
    net_revenue: string;
    paid_orders: number;
    pending_orders: number;
    average_order_value: string;
    items_sold: number;
    distinct_customers: number;
  };
  alerts: {
    products_needing_reorder: number;
    out_of_stock: number;
    pending: number;
    under_review: number;
    approved: number;
    rejected: number;
  };
  sales: { month: string; revenue: string; orders: number }[];
  top_products: Record<string, unknown>[];
  academy: {
    upcoming_classes: number;
    seats_offered: number;
    seats_taken: number;
    fill_rate: number;
    awaiting_payment: number;
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// The platform snapshot
//
// Typed properly rather than as `Record<string, unknown>`, unlike the older
// analytics calls above. Every field below is money-as-a-string or a plain
// count, and the distinction matters at the call site: `total_spent` must
// reach `formatPrice` and must never reach `Number()`.
// ─────────────────────────────────────────────────────────────────────────────

/** Counts by role and by account type, kept apart because they are apart. */
export interface PeopleSnapshot {
  total: number;
  customers: number;
  staff: number;
  admins: number;
  retail: number;
  wholesale_pending: number;
  wholesale_verified: number;
  distributor_pending: number;
  distributor_verified: number;
  verified: number;
  unverified: number;
  deactivated: number;
  with_photograph: number;
  joined_last_30_days: number;
  joined_last_7_days: number;
  have_ordered: number;
  /** A percentage — the one legitimate float in the payload. */
  verified_rate: number;
}

export interface GrowthPoint {
  month: string;
  joined: number;
  /** Cumulative, and it starts from everyone who predates the window. */
  total: number;
}

export interface SalesPoint {
  month: string;
  /** Decimal string. */
  revenue: string;
  orders: number;
  items: number;
}

export interface TopCustomer {
  id: string;
  email: string;
  full_name: string;
  account_type: AccountType;
  /** Decimal string. */
  revenue: string;
  orders: number;
  last_order: string | null;
}

export interface PlatformSnapshot {
  computed_at: string;
  cached: boolean;
  stale_after_seconds: number;

  commerce: {
    gross_revenue: string;
    refunds: string;
    net_revenue: string;
    paid_orders: number;
    pending_orders: number;
    cancelled_orders: number;
    average_order_value: string;
    items_sold: number;
    distinct_customers: number;
    currency: string;
  };
  people: PeopleSnapshot;
  user_growth: GrowthPoint[];
  top_customers: TopCustomer[];
  segments: { account_type: string; revenue: string; orders: number; customers: number }[];
  orders: {
    by_status: Record<string, number>;
    by_payment: Record<string, number>;
    paid_and_awaiting_action: number;
  };
  catalogue: {
    products: { total: number; listed: number; unlisted: number; without_photograph: number };
    categories: number;
    inventory: {
      units_on_hand: number;
      units_reserved: number;
      low_stock: number;
      out_of_stock: number;
    };
    /** Decimal string, at retail — not a profit figure. */
    stock_value_at_retail: string;
  };
  sales: SalesPoint[];
  top_products: { name: string; sku: string; quantity: number; revenue: string }[];
  categories: { name: string; revenue: string; quantity: number }[];
  academy: {
    registrations: Record<string, number>;
    /** What confirmed and attended seats are worth, however they were settled. */
    booked_value: string;
    /** What this system actually watched arrive, via a signed webhook. */
    collected_online: string;
    programmes: number;
    classes: number;
    instructors: number;
  };
  applications: { pending: number; under_review: number; approved: number; rejected: number };
  content: {
    posts: { total: number; live: number; scheduled: number; drafts: number; featured: number };
    subscribers: { pending: number; subscribed: number; unsubscribed: number };
  };
  delivery: {
    runs: Record<string, number>;
    stops: Record<string, number>;
    drivers: number;
  };
}

/** Everything about the platform, in one round trip. Cached for a minute. */
export function getPlatformSnapshot(): Promise<PlatformSnapshot> {
  return apiClient.get<PlatformSnapshot>("/staff/analytics/platform/");
}

// ─────────────────────────────────────────────────────────────────────────────
// The user directory
//
// Read-only by design. `role` is granted by invitation and `account_type` is
// computed when an application is approved — there is deliberately no endpoint
// to set either from this screen, so there is deliberately no binding for it.
// ─────────────────────────────────────────────────────────────────────────────

export interface StaffUser {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  avatar: string | null;
  role: Role;
  account_type: AccountType;
  is_email_verified: boolean;
  is_active: boolean;
  date_joined: string;
  order_count: number;
  /** Decimal string. Never `Number()` it. */
  total_spent: string;
  last_order_at: string | null;
}

export interface StaffUserDetail extends StaffUser {
  applications: {
    id: string;
    application_type: string;
    business_name: string;
    status: string;
    submitted_at: string;
  }[];
  academy_registrations: {
    id: string;
    reference: string;
    status: string;
    registered_at: string;
  }[];
  two_factor_enabled: boolean;
}

/** The chips above the directory. One query server-side, not one per chip. */
export interface UserSummary {
  total: number;
  role_customer: number;
  role_staff: number;
  role_admin: number;
  type_retail: number;
  type_wholesale_pending: number;
  type_wholesale_verified: number;
  type_distributor_pending: number;
  type_distributor_verified: number;
  verified: number;
  deactivated: number;
}

export function listStaffUsers(params?: {
  role?: string;
  account_type?: string;
  is_email_verified?: boolean;
  is_active?: boolean;
  search?: string;
  ordering?: string;
  page?: number;
}): Promise<Paginated<StaffUser>> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    // `false` is a meaningful filter value here — "show me the unverified" —
    // so only null and undefined are dropped. A plain truthiness check would
    // silently turn that filter into "no filter".
    if (value !== undefined && value !== null && value !== "") {
      query.set(key, String(value));
    }
  }
  const suffix = query.toString() ? `?${query}` : "";
  return apiClient.get<Paginated<StaffUser>>(`/staff/users/${suffix}`);
}

export function getStaffUser(id: string): Promise<StaffUserDetail> {
  return apiClient.get<StaffUserDetail>(`/staff/users/${id}/`);
}

/**
 * Administrator actions on an account (F1). Each is audited server-side.
 * Refused with a plain message for your own account, for making a customer
 * into staff (that is an invitation), and for the last active administrator.
 */
export function deactivateUser(id: string, reason = ""): Promise<StaffUserDetail> {
  return apiClient.post<StaffUserDetail>(`/staff/users/${id}/deactivate/`, { reason });
}

export function reactivateUser(id: string): Promise<StaffUserDetail> {
  return apiClient.post<StaffUserDetail>(`/staff/users/${id}/reactivate/`);
}

/**
 * For someone who has lost their phone and their recovery codes. Signs the
 * account out everywhere and emails its owner. The reason is required.
 */
export function removeUserTwoFactor(id: string, reason: string): Promise<StaffUserDetail> {
  return apiClient.post<StaffUserDetail>(`/staff/users/${id}/remove-two-factor/`, { reason });
}

export function changeUserRole(id: string, role: Role): Promise<StaffUserDetail> {
  return apiClient.post<StaffUserDetail>(`/staff/users/${id}/role/`, { role });
}

export function getUserSummary(): Promise<UserSummary> {
  return apiClient.get<UserSummary>("/staff/users/summary/");
}

/** Clear the sixty-second cache, for when a figure needs to be current now. */
export function refreshAnalytics(): Promise<null> {
  return apiClient.post<null>("/staff/analytics/refresh/");
}

// ─────────────────────────────────────────────────────────────────────────────
// Staff invitations (administrators only)
// ─────────────────────────────────────────────────────────────────────────────

export interface StaffInvitation {
  id: string;
  email: string;
  role: "STAFF" | "ADMIN";
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  invited_by_email: string | null;
  /** Empty when the sender's account has no name (P8-F-12). */
  invited_by_name?: string;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export function listInvitations(): Promise<StaffInvitation[]> {
  return apiClient.get<StaffInvitation[]>("/staff/invitations/");
}

/**
 * Invite somebody to the back office.
 *
 * Administrator-only server-side: if staff could invite, the lowest privilege
 * in the back office could mint the highest. Re-inviting an address withdraws
 * the previous link rather than adding a second.
 */
export function invite(email: string, role: "STAFF" | "ADMIN"): Promise<StaffInvitation> {
  return apiClient.post<StaffInvitation>("/staff/invitations/", { email, role });
}

/** Withdraw an unaccepted invitation. Works because the server checks the row. */
export function revokeInvitation(id: string): Promise<StaffInvitation> {
  return apiClient.delete<StaffInvitation>(`/staff/invitations/${id}/`);
}

// ─────────────────────────────────────────────────────────────────────────────
// Newsletter
// ─────────────────────────────────────────────────────────────────────────────

export interface Subscriber {
  id: string;
  email: string;
  status: "PENDING" | "SUBSCRIBED" | "UNSUBSCRIBED";
  source: string;
  confirmed_at: string | null;
  unsubscribed_at: string | null;
  created_at: string;
}

/**
 * Read-only, and deliberately so.
 *
 * There is no "add a subscriber" endpoint anywhere. Every row is supposed to
 * be evidence that a mailbox owner opened a confirmation link, and a way for
 * staff to type an address straight in as SUBSCRIBED would destroy that
 * quietly — surfacing only later, as a spam report.
 */
export function listSubscribers(params?: {
  status?: string;
  search?: string;
  page?: number;
}): Promise<Paginated<Subscriber>> {
  const query = new URLSearchParams();
  if (params?.status) query.set("status", params.status);
  if (params?.search) query.set("search", params.search);
  if (params?.page && params.page > 1) query.set("page", String(params.page));

  const suffix = query.toString() ? `?${query}` : "";
  return apiClient.get<Paginated<Subscriber>>(`/staff/newsletter/${suffix}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// Catalogue, for the product list
// ─────────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// Own-fleet delivery (PRD §13 Q9)
// ─────────────────────────────────────────────────────────────────────────────

export interface Driver {
  id: string;
  full_name: string;
  phone: string;
  vehicle_registration: string;
  vehicle_description: string;
  is_active: boolean;
  /** The account that signs in to the driver app as this driver; null when none is linked. */
  login_email: string | null;
}

export interface DeliveryStop {
  id: string;
  order_number: string;
  sequence: number;
  status: "PENDING" | "DELIVERED" | "FAILED";
  /** Flattened from the order's shipping address: a driver cannot look it up. */
  recipient_name: string;
  address: string;
  phone: string;
  /** Cash owed on an unpaid cash order, as a decimal string; null otherwise (CD-2). */
  amount_to_collect: string | null;
  /** Cash the driver took at this stop; null if none (CD-4). */
  cash_collected: string | null;
  delivered_at: string | null;
  received_by: string;
  failure_reason: string;
  notes: string;
  /** What to hand over (SA-8a.7). No prices: a driver needs none. */
  items: { name: string; quantity: number; unit: string }[];
  /** The customer's note from checkout ("The gate is blue"). */
  customer_notes: string;
}

export interface DeliveryRun {
  id: string;
  /** Null while nobody is assigned (SA-8a.2); the run cannot leave until somebody is. */
  driver: string | null;
  driver_name: string | null;
  /** What the farm calls it ("Afternoon, Kubwa"). May be blank. */
  name: string;
  /** When it is meant to leave, `hh:mm:ss`; null if not set. */
  departs_at: string | null;
  scheduled_for: string;
  status: "PLANNED" | "OUT" | "COMPLETED" | "CANCELLED";
  started_at: string | null;
  completed_at: string | null;
  notes: string;
  stops: DeliveryStop[];
  stop_count: number;
}

export function listDrivers(): Promise<Driver[]> {
  return apiClient.get<Driver[]>("/staff/drivers/");
}

export function createDriver(input: {
  full_name: string;
  phone: string;
  vehicle_registration?: string;
  vehicle_description?: string;
  /** Links an existing account, which then signs in to the driver app (administrators only). */
  user_email?: string;
}): Promise<Driver> {
  return apiClient.post<Driver>("/staff/drivers/", input);
}

/**
 * Edit a driver, deactivate one, or link and unlink the account that signs in
 * (P8-F-3). `user_email: null` unlinks; leaving it out keeps the link as it is.
 * Administrators only; the API refuses an email no account uses, a deactivated
 * account, and one already linked to another driver.
 */
export function updateDriver(
  id: string,
  input: {
    full_name?: string;
    phone?: string;
    vehicle_registration?: string;
    vehicle_description?: string;
    is_active?: boolean;
    user_email?: string | null;
  },
): Promise<Driver> {
  return apiClient.patch<Driver>(`/staff/drivers/${id}/`, input);
}

export function listRuns(status?: string): Promise<DeliveryRun[]> {
  const suffix = status ? `?status=${status}` : "";
  return apiClient.get<DeliveryRun[]>(`/staff/delivery-runs/${suffix}`);
}

/** The runs scheduled for one day, `yyyy-mm-dd`. */
export function listRunsOn(date: string): Promise<DeliveryRun[]> {
  return apiClient.get<DeliveryRun[]>(`/staff/delivery-runs/?date=${encodeURIComponent(date)}`);
}

export function planRun(input: {
  /** Optional: a run may be planned before its driver is known (SA-8a.2). */
  driver?: string | null;
  scheduled_for: string;
  name?: string;
  /** `hh:mm`. */
  departs_at?: string | null;
  notes?: string;
}): Promise<DeliveryRun> {
  return apiClient.post<DeliveryRun>("/staff/delivery-runs/", input);
}

/** Give a planned run its driver, change it, or clear it with null. */
export function assignDriver(runId: string, driverId: string | null): Promise<DeliveryRun> {
  return apiClient.post<DeliveryRun>(`/staff/delivery-runs/${runId}/driver/`, { driver: driverId });
}

/**
 * Load an order onto a run.
 *
 * The server refuses an order that is not packed yet, and one already on an
 * unfinished run — two drivers carrying the same parcel is the failure that
 * prevents. Both come back as a 400 with a message worth showing as-is.
 */
export function addStop(runId: string, orderNumber: string): Promise<DeliveryStop> {
  return apiClient.post<DeliveryStop>(`/staff/delivery-runs/${runId}/stops/`, {
    order_number: orderNumber,
  });
}

/** Set the driving order. Whoever plans the run sorts by geography. */
export function reorderStops(runId: string, stopIds: string[]): Promise<DeliveryStop[]> {
  return apiClient.post<DeliveryStop[]>(`/staff/delivery-runs/${runId}/route/`, {
    stop_ids: stopIds,
  });
}

/**
 * Take an order off a planned run (P8-G-2). The order keeps its status and
 * can go on another run. Refused (400) once the run has left.
 */
export function removeStop(runId: string, stopId: string): Promise<null> {
  return apiClient.delete<null>(`/staff/delivery-runs/${runId}/stops/${stopId}/`);
}

/**
 * Cancel a planned run (P8-G-2). Its orders come off it and can go on another
 * run; the run stays, cancelled. Refused (400) once the run has left.
 */
export function cancelRun(runId: string): Promise<DeliveryRun> {
  return apiClient.post<DeliveryRun>(`/staff/delivery-runs/${runId}/cancel/`);
}

/**
 * The van has left.
 *
 * Moves every packed order on the run to SHIPPED and records a despatch
 * against each, so no order is called shipped without a record of something
 * leaving the building.
 */
export function startRun(runId: string): Promise<DeliveryRun> {
  return apiClient.post<DeliveryRun>(`/staff/delivery-runs/${runId}/start/`);
}

// ── Driver-facing. Scoped server-side to the caller's own runs. ─────────────

export function myRuns(): Promise<DeliveryRun[]> {
  return apiClient.get<DeliveryRun[]>("/delivery/my-runs/");
}

/**
 * Hand the parcel over.
 *
 * `receivedBy` is required by the server: "delivered" with nobody's name
 * against it is the answer that cannot be checked when a customer says it
 * never arrived. On a cash order the driver also sends the full total
 * collected, which pays the order.
 */
export function markDelivered(
  stopId: string,
  receivedBy: string,
  options: { notes?: string; cashCollected?: string } = {},
): Promise<DeliveryStop> {
  // `cash_collected` only on a cash stop: the server refuses cash offered on
  // an order that owes none (spec 18 CD-1).
  return apiClient.post<DeliveryStop>(`/delivery/stops/${stopId}/delivered/`, {
    received_by: receivedBy,
    notes: options.notes ?? "",
    ...(options.cashCollected ? { cash_collected: options.cashCollected } : {}),
  });
}

/**
 * Nobody home, gate locked, address wrong.
 *
 * The order is **not** cancelled — the goods come back to the farm and the
 * order is still owed. Staff are notified so it can be rebooked.
 */
export function markFailed(stopId: string, reason: string): Promise<DeliveryStop> {
  return apiClient.post<DeliveryStop>(`/delivery/stops/${stopId}/failed/`, { reason });
}

// ─────────────────────────────────────────────────────────────────────────────
// Catalogue management
//
// Django Admin is off in production, so these are the only way to add a
// product, change a price or create a category. Everything here is staff-only
// server-side; the screens hide what the API would refuse anyway.
// ─────────────────────────────────────────────────────────────────────────────

export interface StaffProduct {
  id: string;
  sku: string;
  name: string;
  slug: string;
  /** The category's slug, not its id — the API takes and returns slugs here. */
  category: string;
  description: string;
  long_description: string;
  /** Buyer facts (SH-1), optional; the product page shows only the filled ones. */
  origin: string;
  size: string;
  freshness: string;
  storage: string;
  unit: string;
  base_price: string;
  is_active: boolean;
  /** Read-only. Stock belongs to the ledger, reached through restock/adjust. */
  quantity_on_hand: number;
  has_image: boolean;
  created_at: string;
  /** The products screen (SA-8a.8). */
  category_name: string;
  quantity_available: number;
  stock_status: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
  /** The running-low alert. Changing it needs `inventory.manage`. */
  low_stock_threshold: number;
  /** An absolute, signed URL, or null with no photo. */
  primary_image: string | null;
  updated_at: string;
  updated_by_name: string | null;
}

export type ProductInput = Partial<
  Pick<
    StaffProduct,
    | "sku"
    | "name"
    | "category"
    | "description"
    | "long_description"
    | "origin"
    | "size"
    | "freshness"
    | "storage"
    | "unit"
    | "base_price"
    | "is_active"
    | "low_stock_threshold"
  >
>;

export function listStaffProducts(params?: {
  search?: string;
  missing_image?: boolean;
  /** At or under the running-low alert, sold-out included. */
  low_stock?: boolean;
  /** Shown on the shop (true) or hidden (false). */
  is_active?: boolean;
  page?: number;
  pageSize?: number;
}): Promise<Paginated<StaffProduct>> {
  const query = new URLSearchParams();
  if (params?.search) query.set("search", params.search);
  if (params?.missing_image) query.set("missing_image", "true");
  if (params?.low_stock) query.set("low_stock", "true");
  if (params?.is_active !== undefined) query.set("is_active", String(params.is_active));
  if (params?.page) query.set("page", String(params.page));
  if (params?.pageSize) query.set("page_size", String(params.pageSize));

  const suffix = query.toString() ? `?${query}` : "";
  return apiClient.get<Paginated<StaffProduct>>(`/staff/catalogue/products/${suffix}`);
}

/** How many products each filter on the products screen holds. */
export interface ProductCounts {
  total: number;
  low_stock: number;
  missing_image: number;
  hidden: number;
}

export function getProductCounts(search = ""): Promise<ProductCounts> {
  const suffix = search ? `?search=${encodeURIComponent(search)}` : "";
  return apiClient.get<ProductCounts>(`/staff/catalogue/products/counts/${suffix}`);
}

/**
 * Create a product.
 *
 * It starts with an inventory row at zero. Stock is added through
 * `restock()`, so every unit has a ledger movement explaining where it came
 * from — there is deliberately no opening-quantity field.
 */
export function createProduct(input: ProductInput): Promise<StaffProduct> {
  return apiClient.post<StaffProduct>("/staff/catalogue/products/", input);
}

export function updateProduct(slug: string, input: ProductInput): Promise<StaffProduct> {
  return apiClient.patch<StaffProduct>(`/staff/catalogue/products/${slug}/`, input);
}

/**
 * Delete a product.
 *
 * Refused once it has been ordered — that history has to stay explainable.
 * Set `is_active: false` instead; the server says so in its refusal.
 */
export function deleteProduct(slug: string): Promise<null> {
  return apiClient.delete<null>(`/staff/catalogue/products/${slug}/`);
}

export interface StaffCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string | null;
  sort_order: number;
  is_active: boolean;
  product_count: number;
}

export function listStaffCategories(): Promise<StaffCategory[]> {
  return apiClient.get<StaffCategory[]>("/staff/catalogue/categories/");
}

export function createCategory(input: Partial<StaffCategory>): Promise<StaffCategory> {
  return apiClient.post<StaffCategory>("/staff/catalogue/categories/", input);
}

/**
 * Change a category. With `image`, the fields and the photograph go as one
 * multipart PATCH, so a refused photograph saves nothing rather than half the
 * edit. The server checks the photograph like a product one (type, size).
 */
export function updateCategory(
  slug: string,
  input: Partial<Omit<StaffCategory, "image">>,
  image?: File,
): Promise<StaffCategory> {
  const path = `/staff/catalogue/categories/${slug}/`;
  if (!image) return apiClient.patch<StaffCategory>(path, input);

  return apiClient.patchForm<StaffCategory>(path, withFile(input, "image", image));
}

export function deleteCategory(slug: string): Promise<null> {
  return apiClient.delete<null>(`/staff/catalogue/categories/${slug}/`);
}

export interface BulkTier {
  id: string;
  min_quantity: number;
  price_per_unit: string;
  applies_to: string;
}

export function listTiers(slug: string): Promise<BulkTier[]> {
  return apiClient.get<BulkTier[]>(`/staff/catalogue/products/${slug}/tiers/`);
}

export function createTier(slug: string, input: Partial<BulkTier>): Promise<BulkTier> {
  return apiClient.post<BulkTier>(`/staff/catalogue/products/${slug}/tiers/`, input);
}

export function updateTier(slug: string, id: string, input: Partial<BulkTier>): Promise<BulkTier> {
  return apiClient.patch<BulkTier>(`/staff/catalogue/products/${slug}/tiers/${id}/`, input);
}

export function deleteTier(slug: string, id: string): Promise<null> {
  return apiClient.delete<null>(`/staff/catalogue/products/${slug}/tiers/${id}/`);
}

// ─────────────────────────────────────────────────────────────────────────────
// Store settings
// ─────────────────────────────────────────────────────────────────────────────

export interface SiteSettings {
  id: string;
  free_shipping_threshold: string;
  default_currency: string;
  support_email: string;
  support_phone: string;
  /** Shown in the footer and on the contact page. */
  address: string;
  opening_hours: string;
  /** When the farm delivers (SH-2). Empty: nothing is shown. */
  delivery_days: string;
  /** Orders are packed by this time for the day's runs, `hh:mm:ss` (SA-8a.3). Null: not set. */
  packing_cutoff: string | null;
  /** Digits with an optional + (HN-2); shown as a wa.me link. */
  whatsapp_number: string;
  /** An https map link for directions (HN-2). */
  map_url: string;
  /** Farm facts (HN-1): decimal strings or whole numbers; null is "not set, shown nowhere". */
  farm_size_hectares: string | null;
  area_in_use_hectares: string | null;
  team_size: number | null;
  screen_houses: number | null;
  /** The academy's figures on the home page (spec 22). */
  people_trained: number | null;
  certification: string;
  cod_enabled: boolean;
  /** The largest total payable in cash on delivery (A4 BIZ-5). Decimal string. */
  cod_max_order: string;
  guest_checkout_enabled: boolean;
  reservation_minutes: number;
  /** The company's RC number, shown in the footer and the terms. */
  registration_number: string;
  /** Receives the daily Paystack reconciliation report. Empty: nobody. */
  reconciliation_report_to: string;
  updated_at: string;
}

export function getSettings(): Promise<SiteSettings> {
  return apiClient.get<SiteSettings>("/staff/settings/");
}

/**
 * Change the store-wide settings.
 *
 * There is no create — one row, permanently. A second would let checkout and
 * the support chat disagree about the free-shipping threshold again, which is
 * the bug this model exists to prevent.
 */
export function updateSettings(input: Partial<SiteSettings>): Promise<SiteSettings> {
  return apiClient.patch<SiteSettings>("/staff/settings/", input);
}

export interface ShippingRule {
  id: string;
  name: string;
  /** Blank is the nationwide fallback. A named state must exist. */
  state: string;
  flat_rate: string;
  free_threshold_override: string | null;
  priority: number;
  is_active: boolean;
}

export function listShippingRules(): Promise<ShippingRule[]> {
  return apiClient.get<ShippingRule[]>("/staff/shipping-rules/");
}

export function createShippingRule(input: Partial<ShippingRule>): Promise<ShippingRule> {
  return apiClient.post<ShippingRule>("/staff/shipping-rules/", input);
}

export function updateShippingRule(id: string, input: Partial<ShippingRule>): Promise<ShippingRule> {
  return apiClient.patch<ShippingRule>(`/staff/shipping-rules/${id}/`, input);
}

export function deleteShippingRule(id: string): Promise<null> {
  return apiClient.delete<null>(`/staff/shipping-rules/${id}/`);
}

// ─────────────────────────────────────────────────────────────────────────────
// Academy management
// ─────────────────────────────────────────────────────────────────────────────

export interface StaffAcademyClass {
  id: string;
  title: string;
  slug: string;
  instructor: string | null;
  program: string | null;
  scheduled_date: string;
  location: string;
  price: string;
  /** Made by staff; hidden until an administrator sets the price. Never sent. */
  price_pending: boolean;
  total_seats: number;
  /** Derived from real bookings — never sent. */
  seats_taken: number;
  seats_left: number;
  is_active: boolean;
  /** Set once the farm has cancelled the class, for good. */
  cancelled_at: string | null;
  description: string;
  /** The class page (Phase 6, CMS-4). */
  long_description: string;
  topics: string[];
  includes: string[];
  format: "IN_PERSON" | "ONLINE" | "HYBRID";
  level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED" | "ALL_LEVELS";
  duration: string;
  /** Legacy address (seeded classes point into /images/stock/). */
  image: string;
  /** The uploaded cover's URL, or null. Sent only as the `photo` argument. */
  image_photo: string | null;
  /** What the public page shows: the upload, else `image`. */
  image_url: string;
}

/** What a class edit may send; the cover upload is a separate argument. */
export type ClassInput = Partial<
  Omit<StaffAcademyClass, "id" | "slug" | "price_pending" | "seats_taken" | "seats_left" | "cancelled_at" | "image_photo" | "image_url">
>;

/** Newest first. `pageSize` is at most 100. */
export function listStaffClasses(params?: {
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<Paginated<StaffAcademyClass>> {
  const query = new URLSearchParams();
  if (params?.search) query.set("search", params.search);
  if (params?.page) query.set("page", String(params.page));
  if (params?.pageSize) query.set("page_size", String(params.pageSize));

  const suffix = query.toString() ? `?${query}` : "";
  return apiClient.get<Paginated<StaffAcademyClass>>(`/staff/academy/manage/classes/${suffix}`);
}

/** What cancelling a class did. Money taken at the farm goes back by hand. */
export interface ClassCancelled {
  told: number;
  refunded_online: number;
  refund_by_hand: { reference: string; full_name: string; phone: string; amount: string }[];
}

/** Call a class off: everyone booked is emailed the reason and refunded in full. */
export function cancelClass(slug: string, reason: string): Promise<ClassCancelled> {
  return apiClient.post<ClassCancelled>(`/staff/academy/manage/classes/${slug}/cancel/`, { reason });
}

export function createClass(input: ClassInput): Promise<StaffAcademyClass> {
  return apiClient.post<StaffAcademyClass>("/staff/academy/manage/classes/", input);
}

/**
 * With `photo`, the fields and the cover go as one multipart PATCH, so a
 * refused photograph saves nothing (CMS-4). `topics` and `includes` are JSON
 * fields, which DRF reads from a JSON string in multipart.
 */
export function updateClass(
  slug: string,
  input: ClassInput,
  photo?: File,
): Promise<StaffAcademyClass> {
  const path = `/staff/academy/manage/classes/${slug}/`;
  if (!photo) return apiClient.patch<StaffAcademyClass>(path, input);
  return apiClient.patchForm<StaffAcademyClass>(
    path,
    withFile(input, "image_photo", photo, { json: ["topics", "includes"] }),
  );
}

export function deleteClass(slug: string): Promise<null> {
  return apiClient.delete<null>(`/staff/academy/manage/classes/${slug}/`);
}

export interface SeatCheck {
  registrations_holding_seats: number;
  seats_taken: number;
  reconciles: boolean;
}

/** Does the class's seat counter match the bookings that hold seats? */
export function checkSeats(slug: string): Promise<SeatCheck> {
  return apiClient.get<SeatCheck>(`/staff/academy/classes/${slug}/seat-check/`);
}

/**
 * Give back a seat held by an unpaid booking (Phase 1, ACAD-2).
 * 409 if the booking was paid in the meantime.
 */
export function releaseHold(reference: string): Promise<StaffRegistration> {
  return apiClient.post<StaffRegistration>(`/staff/academy/registrations/${reference}/release/`);
}

/** A course of study; dated classes belong to one. `StaffProgramSerializer`. */
export type StaffProgram = {
  id: string;
  title: string;
  slug: string;
  description: string;
  duration: string;
  level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED" | "ALL_LEVELS";
  price: string;
  /** Made by staff; hidden until an administrator sets the price. Never sent. */
  price_pending: boolean;
  certification: string;
  outcomes: string[];
  category: string;
  icon: string;
  sort_order: number;
  is_active: boolean;
};

export type ProgramInput = Partial<Omit<StaffProgram, "id" | "slug" | "price_pending">>;

/** Every programme, active and hidden. Unpaginated. */
export function listStaffPrograms(): Promise<StaffProgram[]> {
  return apiClient.get<StaffProgram[]>("/staff/academy/programs/");
}

export function createProgram(input: ProgramInput): Promise<StaffProgram> {
  return apiClient.post<StaffProgram>("/staff/academy/programs/", input);
}

export function updateProgram(slug: string, input: ProgramInput): Promise<StaffProgram> {
  return apiClient.patch<StaffProgram>(`/staff/academy/programs/${slug}/`, input);
}

/** Refused (400) while classes belong to it; hide it instead. */
export function deleteProgram(slug: string): Promise<null> {
  return apiClient.delete<null>(`/staff/academy/programs/${slug}/`);
}

export interface StaffInstructor {
  id: string;
  name: string;
  title: string;
  bio: string;
  photo: string | null;
  specialties: string[];
  is_active: boolean;
}

export function listInstructors(): Promise<StaffInstructor[]> {
  return apiClient.get<StaffInstructor[]>("/staff/academy/instructors/");
}

export function createInstructor(
  input: Partial<StaffInstructor>,
): Promise<StaffInstructor> {
  return apiClient.post<StaffInstructor>("/staff/academy/instructors/", input);
}

/**
 * With `photo`, the profile and the photo go as one multipart PATCH (CMS-4).
 * `specialties` is a list field, sent as repeated keys. An empty list cannot
 * be expressed that way, so then the photo follows in a request of its own: it
 * used to be dropped, and the save reported as done (A4 FE-27).
 */
export async function updateInstructor(
  id: string,
  input: Partial<Omit<StaffInstructor, "id" | "photo">>,
  photo?: File,
): Promise<StaffInstructor> {
  const path = `/staff/academy/instructors/${id}/`;
  if (!photo) return apiClient.patch<StaffInstructor>(path, input);
  if (input.specialties?.length === 0) {
    await apiClient.patch<StaffInstructor>(path, input);
    return apiClient.patchForm<StaffInstructor>(path, withFile({}, "photo", photo));
  }
  return apiClient.patchForm<StaffInstructor>(path, withFile(input, "photo", photo));
}

export function deleteInstructor(id: string): Promise<null> {
  return apiClient.delete<null>(`/staff/academy/instructors/${id}/`);
}

/**
 * A graduate testimonial (BE #91). Published only with consent recorded: the
 * server and the database refuse otherwise, and new entries start as drafts.
 */
export interface StaffTestimonial {
  id: string;
  quote: string;
  name: string;
  role: string;
  location: string;
  result: string;
  /** A programme's id, or null. */
  program: string | null;
  photo: string | null;
  consent_confirmed: boolean;
  /** How and when they agreed. Staff only; never on the site. */
  consent_note: string;
  is_published: boolean;
  sort_order: number;
}

export type TestimonialInput = Partial<Omit<StaffTestimonial, "id" | "photo">>;

export function listTestimonials(): Promise<StaffTestimonial[]> {
  return apiClient.get<StaffTestimonial[]>("/staff/academy/testimonials/");
}

/** With `photo`, the entry and the photograph go as one multipart request. */
export function createTestimonial(input: TestimonialInput, photo?: File): Promise<StaffTestimonial> {
  const path = "/staff/academy/testimonials/";
  if (!photo) return apiClient.post<StaffTestimonial>(path, input);
  return apiClient.postForm<StaffTestimonial>(path, withFile(input, "photo", photo));
}

export function updateTestimonial(
  id: string,
  input: TestimonialInput,
  photo?: File,
): Promise<StaffTestimonial> {
  const path = `/staff/academy/testimonials/${id}/`;
  if (!photo) return apiClient.patch<StaffTestimonial>(path, input);
  return apiClient.patchForm<StaffTestimonial>(path, withFile(input, "photo", photo));
}

/** Removes it for good: what a graduate who withdraws consent is owed. */
export function deleteTestimonial(id: string): Promise<null> {
  return apiClient.delete<null>(`/staff/academy/testimonials/${id}/`);
}

export interface TaxRule {
  id: string;
  name: string;
  /** A fraction — 0.075 for 7.5%, not 7.5. */
  rate: string;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
}

export function listTaxRules(): Promise<TaxRule[]> {
  return apiClient.get<TaxRule[]>("/staff/tax-rules/");
}

/**
 * Add a tax rate.
 *
 * Dated rather than a single number: an order placed last year was taxed at
 * last year's rate and its total has to keep reconciling. Setting
 * `effective_to` on the old rule is how you retire one — deleting it leaves
 * historic orders with a figure nothing explains.
 */
export function createTaxRule(input: Partial<TaxRule>): Promise<TaxRule> {
  return apiClient.post<TaxRule>("/staff/tax-rules/", input);
}

export function updateTaxRule(id: string, input: Partial<TaxRule>): Promise<TaxRule> {
  return apiClient.patch<TaxRule>(`/staff/tax-rules/${id}/`, input);
}

// ─────────────────────────────────────────────────────────────────────────────
// Blog
// ─────────────────────────────────────────────────────────────────────────────

/**
 * A post as the back office sees it — drafts and scheduled pieces included.
 *
 * `slug` is read-only: the server derives it from the title on create and
 * never rewrites it afterwards. That is deliberate, and worth not "fixing" —
 * a published URL that changes when somebody corrects a typo in the headline
 * breaks every link anyone has already shared.
 */
export interface StaffPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  /** Plain text the server derives from `content`. Read-only. */
  body: string;
  /** The article, as checked blocks; never HTML (spec 20). */
  content: BlogDoc;
  /** Address and size of each photograph `content` uses, by id. Read-only. */
  content_images: Record<string, ImageInfo>;
  category: string;
  /** Legacy: an address pasted before uploads existed. Kept for older posts. */
  cover_image: string;
  /** The uploaded cover's URL, or null (Phase 6, CMS-3). */
  cover_photo: string | null;
  /** What the public site shows: the upload, else the pasted address. */
  cover_url: string | null;
  author_name: string;
  author_role: string;
  /** Worked out by the server from the word count on every save. Read-only. */
  read_minutes: number;
  is_featured: boolean;
  /** Listed under Popular Articles on the blog (up to five, newest first). */
  is_popular: boolean;
  /** Null means draft. A future date publishes itself when it arrives. */
  published_at: string | null;
}

/** The upload is a separate argument to createPost/updatePost, never a field here. */
export type PostInput = Omit<
  StaffPost,
  "id" | "slug" | "cover_photo" | "cover_url" | "body" | "content_images" | "read_minutes"
>;

/**
 * The categories, copied from `core.models.BlogCategory`.
 *
 * Fixed choices rather than free text, so the public page does not end up
 * grouping "Poultry", "poultry farming" and "Poultry Farming" as three
 * different things. Adding one is a migration on the server *and* a line here
 * — the server rejects anything it does not recognise, so the two cannot
 * drift silently in the direction that matters.
 */
export const POST_CATEGORIES = [
  { value: "POULTRY", label: "Poultry farming" },
  { value: "LIVESTOCK", label: "Livestock" },
  { value: "CROPS", label: "Crop production" },
  { value: "FISHERIES", label: "Fisheries and aquaculture" },
  { value: "SOIL", label: "Soil and plant science" },
  { value: "MANAGEMENT", label: "Farm management" },
  { value: "AGRIBUSINESS", label: "Agribusiness" },
] as const;

/** Every post, drafts included. Paginated — this list grows without limit. */
export function listStaffPosts(page?: number): Promise<Paginated<StaffPost>> {
  const suffix = page && page > 1 ? `?page=${page}` : "";
  return apiClient.get<Paginated<StaffPost>>(`/staff/blog/${suffix}`);
}

/**
 * With `cover`, the post and its photograph go as one multipart request, so a
 * refused photograph saves nothing rather than half the post (CMS-3).
 */
export function createPost(input: Partial<PostInput>, cover?: File): Promise<StaffPost> {
  if (cover) {
    return apiClient.postForm<StaffPost>(
      "/staff/blog/",
      withFile(input, "cover_photo", cover, { json: ["content"] }),
    );
  }
  return apiClient.post<StaffPost>("/staff/blog/", input);
}

export function updatePost(
  slug: string,
  input: Partial<PostInput>,
  cover?: File,
): Promise<StaffPost> {
  const path = `/staff/blog/${slug}/`;
  if (cover) {
    return apiClient.patchForm<StaffPost>(
      path,
      withFile(input, "cover_photo", cover, { json: ["content"] }),
    );
  }
  return apiClient.patch<StaffPost>(path, input);
}

export interface BlogImageUpload extends ImageInfo {
  id: string;
}

/**
 * A photograph for use inside a post (spec 20, BE-4). The editor puts the
 * returned id in an image block; the server checks it like a cover.
 */
export function uploadBlogImage(file: File): Promise<BlogImageUpload> {
  return apiClient.postForm<BlogImageUpload>("/staff/blog/images/", withFile({}, "image", file));
}

export function deletePost(slug: string): Promise<null> {
  return apiClient.delete<null>(`/staff/blog/${slug}/`);
}

// ── Distributor tiers and states (Phase 6, CMS-5) ───────────────────────────
// Staff may read; only an administrator may write. Anything applications use
// cannot be deleted, only deactivated; a state a shipping rule names cannot be
// renamed or deleted. The server refuses with a message saying which.

export interface StaffTier {
  id: string;
  code: string;
  name: string;
  description: string;
  min_states: number;
  /** Null means no upper limit. */
  max_states: number | null;
  is_active: boolean;
  application_count: number;
}

export type TierInput = Partial<Omit<StaffTier, "id" | "application_count">>;

export function listDistributorTiers(): Promise<StaffTier[]> {
  return apiClient.get<StaffTier[]>("/staff/tiers/");
}

export function createDistributorTier(input: TierInput): Promise<StaffTier> {
  return apiClient.post<StaffTier>("/staff/tiers/", input);
}

export function updateDistributorTier(id: string, input: TierInput): Promise<StaffTier> {
  return apiClient.patch<StaffTier>(`/staff/tiers/${id}/`, input);
}

export function deleteDistributorTier(id: string): Promise<null> {
  return apiClient.delete<null>(`/staff/tiers/${id}/`);
}

export interface StaffState {
  id: string;
  name: string;
  code: string;
  zone: string;
  is_active: boolean;
  application_count: number;
}

export type StateInput = Partial<Omit<StaffState, "id" | "application_count">>;

export function listStaffStates(): Promise<StaffState[]> {
  return apiClient.get<StaffState[]>("/staff/states/");
}

export function createState(input: StateInput): Promise<StaffState> {
  return apiClient.post<StaffState>("/staff/states/", input);
}

export function updateState(id: string, input: StateInput): Promise<StaffState> {
  return apiClient.patch<StaffState>(`/staff/states/${id}/`, input);
}

export function deleteState(id: string): Promise<null> {
  return apiClient.delete<null>(`/staff/states/${id}/`);
}

// ── System (administrators only) ────────────────────────────────────────────

/** `GET staff/health/`. `client_ip` is the address the rate limits key on. */
export interface StaffHealth {
  version: string;
  database: "up" | "down";
  schema: { expected: string; actual: string | null; correct: boolean };
  client_ip: string;
  num_proxies: number;
}

export function getStaffHealth(): Promise<StaffHealth> {
  return apiClient.get<StaffHealth>("/staff/health/");
}

/**
 * `staff/diagnostics/email/`: the email configuration as the API process sees
 * it. Its shape depends on the transport, so it is rendered generically.
 */
export type EmailDiagnostics = Record<string, unknown> & {
  sent?: { ok: boolean; recipient: string; note?: string; error_type?: string; error?: string };
};

export function getEmailDiagnostics(): Promise<EmailDiagnostics> {
  return apiClient.get<EmailDiagnostics>("/staff/diagnostics/email/");
}

/** Sends a test message to the caller's own address. */
export function sendTestEmail(): Promise<EmailDiagnostics> {
  return apiClient.post<EmailDiagnostics>("/staff/diagnostics/email/");
}

/** One day of Paystack's records compared with ours (Phase 1, spec section 9). */
export interface ReconciliationReport {
  day: string;
  findings: { kind: string; reference: string; detail: string }[];
  transactions_checked: number;
  refunds_checked: number;
  updated_at: string;
}

export function listReconciliationReports(page = 1): Promise<Paginated<ReconciliationReport>> {
  return apiClient.get<Paginated<ReconciliationReport>>(`/staff/payments/reconciliation/?page=${page}`);
}

// ── Service and project pages (Phase 6, CMS-7) ───────────────────────────────

/** An item as staff edit it: the photograph is named by id, not URL. */
export interface StaffShowcaseItem {
  name: string;
  text?: string;
  image_id?: string;
}

export interface StaffShowcase {
  id: string;
  kind: ShowcaseKind;
  slug: string;
  title: string;
  summary: string;
  hero_image: string | null;
  hero_video_url: string;
  is_published: boolean;
  show_in_nav: boolean;
  sort_order: number;
  stats: { label: string; value: string }[];
  steps: { title: string; text: string }[];
  items: StaffShowcaseItem[];
  faqs: { question: string; answer: string }[];
  /** Services only (SP-1): a shop category slug, or null. */
  shop_category: string | null;
  /** Projects only (SP-2): "" when unset. */
  project_status: ProjectStatus | "";
  project_target: string;
  /** The page's uploaded photographs, for the item picker. */
  images: { id: string; image: string | null }[];
  updated_at: string;
}

export type ShowcaseInput = Partial<
  Pick<
    StaffShowcase,
    | "kind"
    | "slug"
    | "title"
    | "summary"
    | "hero_video_url"
    | "is_published"
    | "show_in_nav"
    | "sort_order"
    | "stats"
    | "steps"
    | "items"
    | "faqs"
    | "shop_category"
    | "project_status"
    | "project_target"
  >
> & { remove_hero_image?: boolean };

const SHOWCASE_BLOCKS = ["stats", "steps", "items", "faqs"];

/** Every record, drafts included. */
export function listStaffShowcase(): Promise<StaffShowcase[]> {
  return apiClient.get<StaffShowcase[]>("/staff/showcase/");
}

/** A new record starts as a draft; slug and kind are fixed once created. */
export function createShowcase(input: ShowcaseInput): Promise<StaffShowcase> {
  return apiClient.post<StaffShowcase>("/staff/showcase/", input);
}

/**
 * Save a record. With a hero photograph the whole change travels as one
 * multipart request (blocks as JSON strings), so it lands or fails together.
 */
export function updateShowcase(
  slug: string,
  input: ShowcaseInput,
  hero?: File,
): Promise<StaffShowcase> {
  const path = `/staff/showcase/${slug}/`;
  if (!hero) return apiClient.patch<StaffShowcase>(path, input);
  return apiClient.patchForm<StaffShowcase>(
    path,
    withFile(input, "hero_image", hero, { json: SHOWCASE_BLOCKS }),
  );
}

/** Deleting a record brings back the page's built-in content. */
export function deleteShowcase(slug: string): Promise<null> {
  return apiClient.delete<null>(`/staff/showcase/${slug}/`);
}

export function uploadShowcaseImage(
  slug: string,
  file: File,
): Promise<{ id: string; image: string | null }> {
  const form = new FormData();
  form.append("image", file);
  return apiClient.postForm(`/staff/showcase/${slug}/images/`, form);
}

/** Refused while an item uses the photograph. */
export function deleteShowcaseImage(slug: string, id: string): Promise<null> {
  return apiClient.delete<null>(`/staff/showcase/${slug}/images/${id}/`);
}

/* ── Site photographs (Phase 6, CMS-8) ─────────────────────────────────── */

/** A library photograph, with the places that use it. */
export interface StaffSitePhoto {
  id: string;
  image: string | null;
  url: string | null;
  alt_text: string;
  label: string;
  width: number;
  height: number;
  slots: string[];
  slot_count: number;
  created_at: string;
}

/** One place with a chosen photograph. */
export interface StaffPhotoSlot {
  key: string;
  photo: string;
  image: string | null;
  alt_text: string;
}

export function listSitePhotos(): Promise<StaffSitePhoto[]> {
  return apiClient.get<StaffSitePhoto[]>("/staff/site-photos/");
}

export function uploadSitePhoto(
  file: File,
  input: { alt_text: string; label?: string },
): Promise<StaffSitePhoto> {
  return apiClient.postForm<StaffSitePhoto>("/staff/site-photos/", withFile(input, "image", file));
}

export function updateSitePhoto(
  id: string,
  input: { alt_text?: string; label?: string },
): Promise<StaffSitePhoto> {
  return apiClient.patch<StaffSitePhoto>(`/staff/site-photos/${id}/`, input);
}

/** Refused (400) while a place uses the photograph. */
export function deleteSitePhoto(id: string): Promise<null> {
  return apiClient.delete<null>(`/staff/site-photos/${id}/`);
}

export function listPhotoSlots(): Promise<StaffPhotoSlot[]> {
  return apiClient.get<StaffPhotoSlot[]>("/staff/site-photos/slots/");
}

export function choosePhotoForPlace(key: string, photo: string): Promise<StaffPhotoSlot> {
  return apiClient.put<StaffPhotoSlot>(`/staff/site-photos/slots/${key}/`, { photo });
}

/** The place shows its built-in photograph again. */
export function clearPlace(key: string): Promise<null> {
  return apiClient.delete<null>(`/staff/site-photos/slots/${key}/`);
}

// ─────────────────────────────────────────────────────────────────────────────
// Today's takings, and the back office's one search box
// ─────────────────────────────────────────────────────────────────────────────

/** Headline figures for a window. `analytics.finance` only: the takings are an administrator's. */
export interface PeriodFigures {
  computed_at: string;
  gross_revenue: string;
  net_revenue: string;
  paid_orders: number;
}

export function getFiguresFor(start: string, end: string): Promise<PeriodFigures> {
  const query = new URLSearchParams({ start, end });
  return apiClient.get<PeriodFigures>(`/staff/analytics/overview/?${query}`);
}

/**
 * The top bar's search (SA-8a.9). `products` is null without `catalog.edit`
 * and `people` without `customers.view`: the server leaves them out.
 */
export interface SearchResults {
  orders: {
    order_number: string;
    customer_name: string;
    status: string;
    /** What the orders list reads an order's stage from (P8-F-12). */
    payment_method: string;
    payment_status: string;
    payment_failed: boolean;
    placed_at: string;
  }[];
  products: { slug: string; name: string; sku: string; is_active: boolean }[] | null;
  people: { id: string; full_name: string; email: string; role: string }[] | null;
}

export function searchBackOffice(q: string): Promise<SearchResults> {
  return apiClient.get<SearchResults>(`/staff/search/?q=${encodeURIComponent(q)}`);
}
