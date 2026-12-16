/**
 * Every page the site has, in one list (Phase 7 step 7, VR-1;
 * `product-docs/15_VERIFY_SPEC.md`), for the probe and the site-wide axe pass.
 *
 * A page added under `app/` must be added here: `tests/e2e-routes.test.ts`
 * fails on any `page.tsx` this list does not account for.
 */

const API = process.env.E2E_API_URL ?? "http://127.0.0.1:8000/api/v1";

/** Signed out. */
export const PUBLIC_ROUTES = [
  "/",
  "/market",
  "/about",
  "/contact",
  "/categories",
  "/shop/vegetables",
  "/academy",
  "/academy/programs",
  "/blog",
  "/become-wholesaler",
  "/become-distributor",
  "/login",
  "/register",
  "/forgot-password",
  "/privacy",
  "/terms",
  "/cookies",
  "/saved",
  "/projects",
  "/projects/water-factory",
  "/services/poultry",
  "/services/fish-farming",
  "/design-system",
];

/** Signed in as a customer with one order placed. `{order}` is its number. */
export const CUSTOMER_ROUTES = [
  // Home in the customer area: where signing in lands.
  "/account",
  // The market inside the customer area.
  "/shop",
  "/profile",
  "/saved",
  "/orders",
  "/orders/{order}",
  "/orders/{order}/receipt",
  "/academy/dashboard",
  "/checkout",
  // Signed out these two show a sign-in prompt; signed in, the application
  // form, which the signed-out sweep never reached.
  "/become-distributor",
  "/become-wholesaler",
];

/** Signed in as the e2e administrator. */
export const ADMIN_ROUTES = [
  "/admin",
  "/admin/orders",
  "/admin/analytics",
  "/admin/products",
  "/admin/categories",
  "/admin/inventory",
  "/admin/users",
  "/admin/applications",
  "/admin/subscribers",
  "/admin/academy",
  "/admin/showcase",
  "/admin/photos",
  "/admin/blog",
  "/admin/staff",
  "/admin/distribution",
  "/admin/settings",
  "/admin/system",
];

/** Signed in as the e2e driver. */
export const DRIVER_ROUTES = ["/driver"];

/**
 * Pages reached only through a link with a token or a reference, or only
 * as a redirect. They are covered by the specs of their flows, not here.
 */
export const FLOW_ONLY_ROUTES = [
  "/accept-invitation",
  "/checkout/confirm",
  "/newsletter/confirm",
  "/newsletter/unsubscribe",
  "/reset-password",
  "/verify-email",
  "/academy/registrations/[reference]",
  // One order in the back office (SA-8c), reached from the orders list.
  "/admin/orders/[orderNumber]",
];

/** The dynamic pages `dynamicRoutes()` resolves, one record each. */
export const DYNAMIC_KINDS = ["/shop/[category]/[product]", "/blog/[slug]", "/academy/classes/[slug]"];

/**
 * Dynamic pages resolved from the API: one of each. A kind with no records
 * locally (blog posts, say) is left out and named in `missing`.
 */
export async function dynamicRoutes(): Promise<{ routes: string[]; missing: string[] }> {
  async function data<T>(path: string): Promise<T | undefined> {
    const response = await fetch(`${API}${path}`);
    if (!response.ok) return undefined;
    return ((await response.json()) as { data: T }).data;
  }

  const routes: string[] = [];
  const missing: string[] = [];

  const products = await data<{ results: { slug: string; category_slug: string }[] }>("/products/?page_size=1");
  const product = products?.results[0];
  if (product) routes.push(`/shop/${product.category_slug}/${product.slug}`);
  else missing.push("/shop/[category]/[product]");

  const posts = await data<{ results: { slug: string }[] }>("/blog/?page_size=1");
  const post = posts?.results[0];
  if (post) routes.push(`/blog/${post.slug}`);
  else missing.push("/blog/[slug]");

  const classes = await data<{ slug: string }[]>("/academy/classes/");
  const cls = classes?.[0];
  if (cls) routes.push(`/academy/classes/${cls.slug}`);
  else missing.push("/academy/classes/[slug]");

  return { routes, missing };
}
