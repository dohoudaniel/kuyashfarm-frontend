/**
 * Types mirroring the backend's API contract.
 *
 * Field names are snake_case because that is what the API sends. Translating
 * to camelCase at the boundary was how the previous client silently broke:
 * it read `data.accessToken` while the server sent `access_token`, so the
 * token was always `undefined` and every authenticated call failed.
 *
 * These can be regenerated from the backend's OpenAPI schema:
 *   uv run python manage.py spectacular --file schema.yml   (backend)
 *   npx openapi-typescript schema.yml -o lib/api/schema.d.ts (frontend)
 */

/** Every response from the API has this shape. */
export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  errors: ApiFieldError[];
}

export interface ApiFieldError {
  field?: string;
  messages?: string[];
  [key: string]: unknown;
}

export interface Paginated<T> {
  results: T[];
  count: number;
  page: number;
  pages: number;
  next: string | null;
  previous: string | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Identity
// ─────────────────────────────────────────────────────────────────────────────
export type Role = "CUSTOMER" | "STAFF" | "ADMIN";

export type AccountType =
  | "RETAIL"
  | "WHOLESALE_PENDING"
  | "WHOLESALE_VERIFIED"
  | "DISTRIBUTOR_PENDING"
  | "DISTRIBUTOR_VERIFIED";

export interface User {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  /**
   * An absolute URL, or null when none has been uploaded.
   *
   * Null rather than `""` on purpose — the account menu switches on it to
   * choose between the photograph and the initials, and an empty string is a
   * confusing thing to have to remember is falsy. The server builds the
   * absolute form; a relative `/media/...` path would resolve against *this*
   * origin, where nothing is listening.
   */
  avatar: string | null;
  role: Role;
  account_type: AccountType;
  is_email_verified: boolean;
  /** Server-computed. Never derive entitlement on the client. */
  gets_bulk_pricing: boolean;
  is_back_office: boolean;
  /**
   * Where the back office lives, or null.
   *
   * Served only to back-office users. It used to be a NEXT_PUBLIC_ADMIN_URL,
   * which Next.js inlines at build time — so the path shipped inside the
   * JavaScript bundle served to every anonymous visitor, publishing the exact
   * thing an unguessable admin URL exists to keep quiet.
   */
  admin_url: string | null;
  /**
   * What this account may do, from the API's one table (spec 24), such as
   * "orders.view". The API enforces each one; the apps read them to decide
   * what to show.
   */
  abilities: string[];
  /** The apps this account belongs in: "admin" or "staff", and "driver". */
  apps: string[];
  /** Has an active driver profile (the driver app). */
  is_driver: boolean;
  date_joined: string;
}

export interface AuthResult {
  user: User;
  access_token: string;
}

export interface Address {
  id: string;
  label: string;
  recipient_name: string;
  street: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  phone: string;
  is_default: boolean;
  created_at: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Catalogue
// ─────────────────────────────────────────────────────────────────────────────
export type StockStatus = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string | null;
  sort_order: number;
  product_count: number;
}

export interface BulkTier {
  min_quantity: number;
  /** Decimal string. Never parse money into a float. */
  price_per_unit: string;
  saving_per_unit: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  slug: string;
  /** The category's primary key. Not usable in a URL — see `category_slug`. */
  category: string;
  category_name: string;
  /**
   * The URL segment for `/shop/[category]/[product]`.
   *
   * Needed by anything rendering a product link without already knowing which
   * category it came from — the wishlist, search, cross-category strips.
   */
  category_slug: string;
  description: string;
  unit: string;
  base_price: string;
  /** What THIS caller pays for one. Computed server-side. */
  unit_price: string;
  primary_image: string | null;
  available_stock: number;
  stock_status: StockStatus;
  has_bulk_pricing: boolean;
}

export interface ProductDetail extends Product {
  long_description: string;
  images: { id: string; image: string; alt_text: string; is_primary: boolean }[];
  bulk_tiers: BulkTier[];
  low_stock_threshold: number;
  /** Buyer facts (SH-1). Each is "" until staff fill it in; show only the filled ones. */
  origin: string;
  size: string;
  freshness: string;
  storage: string;
}

export interface PriceQuote {
  product: string;
  quantity: number;
  unit_price: string;
  line_total: string;
  retail_unit_price: string;
  saving: string;
  available_stock: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Cart & checkout
// ─────────────────────────────────────────────────────────────────────────────
export interface CartItem {
  id: string;
  product_slug: string;
  product_name: string;
  /** Absolute URL of the product's primary photograph, or null if it has none. */
  image: string | null;
  unit: string;
  quantity: number;
  unit_price: string;
  line_total: string;
  available_stock: number;
}

export interface Cart {
  id: string;
  items: CartItem[];
  item_count: number;
  subtotal: string;
  updated_at: string;
}

export interface QuoteLine {
  product_slug: string;
  product_name: string;
  quantity: number;
  unit_price: string;
  line_total: string;
  retail_unit_price: string;
}

/** The authoritative totals. The client renders these; it never computes them. */
export interface CheckoutQuote {
  lines: QuoteLine[];
  subtotal: string;
  discount_total: string;
  shipping_total: string;
  tax_total: string;
  tax_rate: string;
  grand_total: string;
  currency: string;
  free_shipping_threshold: string;
  amount_to_free_shipping: string;
  /**
   * False when no delivery fee covers the state (nor an "everywhere else"
   * one): an order there is refused and `shipping_total` means nothing yet
   * (P8-C-1).
   */
  delivers: boolean;
  /**
   * Whether this customer may pay this total in cash, and if not, why, in
   * words for them (A4 BIZ-5). Absent until the API that sends it is live.
   */
  cash_on_delivery?: { available: boolean; reason: string };
}

export interface ShippingAddressInput {
  recipient_name: string;
  street: string;
  city: string;
  state: string;
  postal_code?: string;
  country?: string;
  phone: string;
}

export type PaymentMethod = "PAYSTACK" | "COD";

// ─────────────────────────────────────────────────────────────────────────────
// Orders
// ─────────────────────────────────────────────────────────────────────────────
export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "PACKED"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED"
  | "REFUNDED";

export type PaymentStatus =
  | "UNPAID"
  | "AUTHORIZED"
  | "PAID"
  | "PARTIALLY_REFUNDED"
  // Paystack accepted a refund and has not confirmed it yet (backend P3).
  | "REFUND_PENDING"
  | "REFUNDED"
  | "FAILED";

export interface OrderItem {
  id: string;
  /**
   * The product as it exists *now*, for "buy these again".
   *
   * Everything else on this line is a snapshot of the sale. This one is not,
   * deliberately: reordering has to reach the live product, not the name it
   * had at the time. Safe because a product with order history cannot be
   * deleted — at worst the slug resolves to something deactivated, which the
   * cart refuses with a message the customer can act on.
   */
  product_slug: string;
  product_name_snapshot: string;
  sku_snapshot: string;
  unit_snapshot: string;
  image_snapshot: string;
  quantity: number;
  unit_price: string;
  line_total: string;
}

export interface OrderStatusEvent {
  from_status: string;
  to_status: string;
  note: string;
  created_at: string;
}

export interface Shipment {
  carrier: string;
  /** Blank on our own van. */
  tracking_number: string;
  tracking_url: string;
  /** Who is bringing it, on our own van; blank for a courier. */
  driver_name?: string;
  driver_phone?: string;
  estimated_delivery: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
}

export interface OrderSummary {
  id: string;
  order_number: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  /**
   * How the customer chose to pay. The list has always sent it; the customer
   * area needs it to tell an unfinished card payment from a new cash order,
   * which also starts pending and unpaid. Optional as in the schema.
   */
  payment_method?: PaymentMethod;
  grand_total: string;
  currency: string;
  item_count: number;
  /**
   * The first line's product name as ordered, and how many lines there are,
   * so a row in the customer's order list says what it was ("Brown rice and
   * 2 more"). Optional until every API serving the site sends them.
   */
  lead_item?: string;
  line_count?: number;
  placed_at: string;
}

/** What placing an order answers. */
export interface PlacedOrder extends Order {
  /** The order already existed and did not take the details sent this time. */
  details_kept: boolean;
}

export interface Order extends OrderSummary {
  email: string;
  /** How the customer chose to pay; the order page says so (P8-C-4). */
  payment_method: PaymentMethod;
  subtotal: string;
  discount_total: string;
  shipping_total: string;
  tax_total: string;
  shipping_address: ShippingAddressInput;
  billing_address: ShippingAddressInput;
  customer_notes: string;
  is_cancellable: boolean;
  items: OrderItem[];
  status_events: OrderStatusEvent[];
  shipments: Shipment[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Store configuration
// ─────────────────────────────────────────────────────────────────────────────
export interface StoreConfig {
  currency: string;
  /** One source of truth. Never hardcode this in a component again. */
  free_shipping_threshold: string;
  cod_enabled: boolean;
  /** The largest total payable in cash on delivery (A4 BIZ-5). Decimal string. */
  cod_max_order?: string;
  guest_checkout_enabled: boolean;
  support_email: string;
  support_phone: string;
  /** Footer contact details. Editable in the back office, never in a component. */
  address: string;
  opening_hours: string;
  /** The company's RC number; empty until the owner sets it, and then not shown. */
  registration_number: string;
  /** When the farm delivers, e.g. "Tuesdays and Fridays" (SH-2). "" until set. */
  delivery_days: string;
  /** Digits with an optional + (HN-2). "" until set; shown as a wa.me link. */
  whatsapp_number: string;
  /** An https map link for directions (HN-2). "" until set. */
  map_url: string;
  /** The farm's own numbers (HN-1). Read them through `lib/facts.ts`, never directly. */
  farm_facts: FarmFacts;
}

/** Each value is null until the owner sets it, and a null fact is shown nowhere. */
export interface FarmFacts {
  /** Decimal string, e.g. "56.00". */
  farm_size_hectares: string | null;
  area_in_use_hectares: string | null;
  team_size: number | null;
  screen_houses: number | null;
  /** People the academy has trained (spec 22); null: not shown. */
  people_trained: number | null;
  /** Who certifies the academy, e.g. "NABTEB" (spec 22); empty: not shown. */
  certification: string;
}

/** One state the farm delivers to, from the active shipping rules (SH-2). */
export interface DeliveryArea {
  name: string;
  /** Empty for the nationwide fallback. */
  state: string;
  flat_rate: string;
  /** Orders at or above this total deliver free here. */
  free_threshold: string;
}

/** `GET /delivery/`: where, how much and when. Agrees with the checkout quote. */
export interface DeliveryInfo {
  areas: DeliveryArea[];
  /** The rule for states not listed, or null if the farm delivers only to the listed ones. */
  everywhere_else: DeliveryArea | null;
  free_shipping_threshold: string;
  delivery_days: string;
}
