import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * What the server sends for `/shop` (A4 UX-14).
 *
 * The shop became the public shop, but it kept the first paint it had when only
 * customers used it: the server wrapped it in the account frame for everybody.
 * A visitor saw a customer's sidebar flash past, and a search engine never saw
 * the header, "Sign in" or the footer.
 */

const auth = vi.hoisted(() => ({
  value: { user: null as unknown, isAuthenticated: false, isLoading: true, getsBulkPricing: false },
}));
vi.mock("@kuyash/auth/AuthContext", () => ({ useAuth: () => auth.value }));

const nav = vi.hoisted(() => ({ pathname: "/shop" }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@kuyash/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@kuyash/api/client")>()),
  hasSessionHint: () => true,
}));
vi.mock("@/components/account/AccountShell", () => ({
  AccountShell: ({ children }: { children: React.ReactNode }) => <div>Account frame{children}</div>,
}));
vi.mock("@/components/layout/Navbar", () => ({ Navbar: () => <header>Public header</header> }));
vi.mock("@/components/layout/Footer", () => ({ Footer: () => <footer>Public footer</footer> }));
vi.mock("@/components/layout/RouteProgress", () => ({ RouteProgress: () => null }));
vi.mock("@/components/layout/ApiStatusBanner", () => ({ ApiStatusBanner: () => null }));
vi.mock("@/components/layout/PageTransition", () => ({
  PageTransition: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@kuyash/auth/SessionNotice", () => ({ SessionNotice: () => null }));

const { SiteChrome } = await import("@/components/layout/SiteChrome");
const { SaveButton } = await import("@/components/shop/SaveButton");

const chrome = () => (
  <SiteChrome>
    <p>The page</p>
  </SiteChrome>
);

beforeEach(() => {
  nav.pathname = "/shop";
  auth.value = { user: null, isAuthenticated: false, isLoading: true, getsBulkPricing: false };
  document.body.innerHTML = "";
});

describe("the first paint of the shop", () => {
  it("is the public site, with its header and footer", () => {
    const html = renderToString(chrome());
    expect(html).toContain("Public header");
    expect(html).toContain("Public footer");
    expect(html).not.toContain("Account frame");
  });

  it("is still the account frame on a page only customers use", () => {
    nav.pathname = "/orders";
    expect(renderToString(chrome())).toContain("Account frame");
  });

  it("becomes the account frame in the browser of someone who may be signed in", async () => {
    const box = document.createElement("div");
    document.body.append(box);
    box.innerHTML = renderToString(chrome());
    const problems = vi.fn();
    await act(async () => {
      hydrateRoot(box, chrome(), { onRecoverableError: problems });
    });
    expect(box.textContent).toContain("Account frame");
    expect(problems).not.toHaveBeenCalled();
  });
});

describe("a save heart", () => {
  it("agrees with the server's page when sign-in finishes first", async () => {
    const heart = () => (
      <div>
        <SaveButton slug="bananas" productName="Bananas" />
      </div>
    );
    const box = document.createElement("div");
    document.body.append(box);
    box.innerHTML = renderToString(heart());
    auth.value = { user: {}, isAuthenticated: true, isLoading: false, getsBulkPricing: false };
    const problems = vi.fn();
    await act(async () => {
      hydrateRoot(box, heart(), { onRecoverableError: problems });
    });
    expect(problems).not.toHaveBeenCalled();
    expect(box.querySelector("button")).not.toBeNull();
  });
});
