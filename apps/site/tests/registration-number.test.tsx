/**
 * The company's registration (RC) number in the footer and the terms (launch
 * checklist G). It comes from the store settings via `/config/`; until the
 * owner enters it, nothing is shown — no placeholder, no invented number.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Footer } from "@/components/layout/Footer";
import type { StoreConfig } from "@kuyash/api/types";
import { registrationLabel } from "@/lib/registration";

const BASE: StoreConfig = {
  currency: "NGN",
  free_shipping_threshold: "80000.00",
  cod_enabled: false,
  guest_checkout_enabled: true,
  support_email: "support@example.com",
  support_phone: "",
  address: "",
  opening_hours: "",
  registration_number: "",
  delivery_days: "",
  whatsapp_number: "",
  map_url: "",
  farm_facts: { farm_size_hectares: null, area_in_use_hectares: null, team_size: null, screen_houses: null, people_trained: null, certification: "" },
};

describe("registrationLabel", () => {
  it("shows nothing when there is no number", () => {
    expect(registrationLabel("")).toBeNull();
    expect(registrationLabel("   ")).toBeNull();
  });

  it("keeps a number entered with its prefix as entered", () => {
    expect(registrationLabel("RC 1234567")).toBe("RC 1234567");
    expect(registrationLabel("BN 7654321")).toBe("BN 7654321");
  });

  it("names a bare number as an RC number", () => {
    expect(registrationLabel("1234567")).toBe("RC 1234567");
  });
});

describe("the footer", () => {
  it("shows the number once the owner has entered it", () => {
    render(<Footer config={{ ...BASE, registration_number: "RC 1234567" }} />);
    expect(screen.getByText(/RC 1234567/)).toBeInTheDocument();
  });

  it("shows no registration line without one", () => {
    const { container } = render(<Footer config={BASE} />);
    expect(container.textContent).not.toMatch(/\bRC\b/);
  });
});

describe("the terms page", () => {
  it("names the business and its number when set", async () => {
    vi.resetModules();
    vi.doMock("@kuyash/api/store-config", () => ({
      storeConfig: async () => ({ ...BASE, registration_number: "RC 1234567" }),
    }));
    const { default: TermsPage } = await import("@/app/terms/page");
    render(await TermsPage());
    expect(screen.getByText(/RC 1234567/)).toBeInTheDocument();
    vi.doUnmock("@kuyash/api/store-config");
  });

  // The number belongs to the company, not to the trading name. The owner kept
  // the full name on the legal pages (26 December 2026).
  it("puts the business's full name beside its number, not the trading name", async () => {
    vi.resetModules();
    vi.doMock("@kuyash/api/store-config", () => ({
      storeConfig: async () => ({ ...BASE, registration_number: "RC 1234567" }),
    }));
    const { default: TermsPage } = await import("@/app/terms/page");
    render(await TermsPage());
    expect(screen.getByText(/RC 1234567/)).toHaveTextContent(/^Kuyash Integrated Farm, registration number RC 1234567\.$/);
    vi.doUnmock("@kuyash/api/store-config");
  });

  it("says nothing about a number that has not been given", async () => {
    vi.resetModules();
    vi.doMock("@kuyash/api/store-config", () => ({ storeConfig: async () => BASE }));
    const { default: TermsPage } = await import("@/app/terms/page");
    const { container } = render(await TermsPage());
    expect(container.textContent).not.toMatch(/registration number|\bRC\b/i);
    vi.doUnmock("@kuyash/api/store-config");
  });
});
