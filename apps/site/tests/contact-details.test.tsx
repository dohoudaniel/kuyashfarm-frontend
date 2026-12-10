import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

/**
 * The contact page's details (A3 sections 4 and 6).
 *
 * DESIGN's contact page arrived in Phase 0 with its own copy of the phone,
 * email, address and opening hours — a third set, next to the footer's and
 * the chat widget's, which both read `/config/` because the copies had
 * already drifted once. Its "Follow Us" icons all linked to `#`.
 *
 * Now the details come from `/config/`, an outage shows none rather than
 * stale ones, and a social icon appears only for an account in SOCIAL_LINKS.
 */

const api = { getContactFormToken: vi.fn(), sendContactMessage: vi.fn() };
vi.mock("@kuyash/api/contact", () => ({
  getContactFormToken: (...a: unknown[]) => api.getContactFormToken(...a),
  sendContactMessage: (...a: unknown[]) => api.sendContactMessage(...a),
}));

const getStoreConfig = vi.fn();
vi.mock("@kuyash/api/cart", () => ({ getStoreConfig: () => getStoreConfig() }));

const ContactPage = (await import("@/app/contact/page")).default;

const config = {
  support_email: "support@kuyashfarm.com",
  support_phone: "+234 800 000 0000",
  opening_hours: "Mon–Fri, 9am–5pm",
  address: "Km 4, Keffi Road, Nasarawa State",
};

beforeEach(() => {
  vi.clearAllMocks();
  api.getContactFormToken.mockResolvedValue("signed-token");
});

describe("the contact page's details", () => {
  it("shows the phone, email, address and hours the store has configured", async () => {
    getStoreConfig.mockResolvedValue(config);
    render(<ContactPage />);

    expect(await screen.findByRole("link", { name: "+234 800 000 0000" })).toHaveAttribute(
      "href",
      "tel:+2348000000000",
    );
    expect(screen.getByRole("link", { name: "support@kuyashfarm.com" })).toHaveAttribute(
      "href",
      "mailto:support@kuyashfarm.com",
    );
    expect(screen.getByText("Km 4, Keffi Road, Nasarawa State")).toBeInTheDocument();
    expect(screen.getByText("Mon–Fri, 9am–5pm")).toBeInTheDocument();
  });

  it("shows no copy of its own", async () => {
    getStoreConfig.mockResolvedValue(config);
    render(<ContactPage />);
    await screen.findByText("Mon–Fri, 9am–5pm");

    expect(screen.queryByText(/kuyashfarmltd@gmail\.com/)).not.toBeInTheDocument();
    expect(screen.queryByText(/902 899 1521/)).not.toBeInTheDocument();
    expect(screen.queryByText(/8:00 AM – 6:00 PM/)).not.toBeInTheDocument();
  });

  it("shows no details, rather than stale ones, when the API is down", async () => {
    getStoreConfig.mockRejectedValue(new Error("ECONNREFUSED"));
    render(<ContactPage />);
    await new Promise((r) => setTimeout(r, 0));

    expect(screen.queryByRole("link", { name: /^\+234/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/kuyashfarmltd@gmail\.com/)).not.toBeInTheDocument();
  });

  it("links no social icon to '#'", async () => {
    getStoreConfig.mockResolvedValue(config);
    const { container } = render(<ContactPage />);
    await screen.findByText("Mon–Fri, 9am–5pm");

    expect(container.querySelector('a[href="#"]')).toBeNull();
  });
});
