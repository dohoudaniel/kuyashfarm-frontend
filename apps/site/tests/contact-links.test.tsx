import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { EmailLink, PhoneLink } from "@kuyash/site-kit/contact/ContactLink";
import { StoreConfigProvider, useStoreConfig } from "@kuyash/site-kit/contact/StoreConfigContext";
import { Footer } from "@/components/layout/Footer";
import type { StoreConfig } from "@kuyash/api/types";
import { enquiryHref, mailtoHref, telHref } from "@kuyash/site-kit/lib/contact";

/**
 * The shared contact links (D-07).
 *
 * Phones were plain text on every page but the contact page and the chat
 * widget, and those two each built their own `tel:` link. One helper now
 * formats every phone as a `tel:` link and every email as a `mailto:` link,
 * and the store settings reach Client Components through one provider.
 */

const CONFIG: StoreConfig = {
  currency: "NGN",
  free_shipping_threshold: "80000.00",
  cod_enabled: true,
  guest_checkout_enabled: true,
  support_email: "office@example.com",
  support_phone: "+234 800 000 0000",
  address: "A configured address",
  opening_hours: "Mon–Fri",
  registration_number: "",
  delivery_days: "",
  whatsapp_number: "",
  map_url: "",
  farm_facts: { farm_size_hectares: null, area_in_use_hectares: null, team_size: null, screen_houses: null, people_trained: null, certification: "" },
};

describe("the contact helpers", () => {
  it("make a dialable tel: link from a number as people write it", () => {
    expect(telHref("+234 800 000 0000")).toBe("tel:+2348000000000");
    expect(telHref("(0803) 987-6543")).toBe("tel:08039876543");
  });

  it("make a mailto: link from an address", () => {
    expect(mailtoHref(" office@example.com ")).toBe("mailto:office@example.com");
  });

  it("make no link from an empty setting", () => {
    expect(telHref("")).toBeNull();
    expect(telHref("   ")).toBeNull();
    expect(telHref(undefined)).toBeNull();
    expect(mailtoHref("")).toBeNull();
    expect(mailtoHref(null)).toBeNull();
  });

  it("send an enquiry to the configured address, or to the contact form", () => {
    expect(enquiryHref("office@example.com")).toBe("mailto:office@example.com");
    expect(enquiryHref("")).toBe("/contact");
  });
});

describe("PhoneLink and EmailLink", () => {
  it("render the value as a tappable link", () => {
    render(
      <>
        <PhoneLink value="+234 800 000 0000" />
        <EmailLink value="office@example.com" />
      </>,
    );

    expect(screen.getByRole("link", { name: "+234 800 000 0000" })).toHaveAttribute("href", "tel:+2348000000000");
    expect(screen.getByRole("link", { name: "office@example.com" })).toHaveAttribute(
      "href",
      "mailto:office@example.com",
    );
  });

  it("render nothing for an empty setting", () => {
    const { container } = render(
      <>
        <PhoneLink value="" />
        <EmailLink value={undefined} />
      </>,
    );

    expect(container).toBeEmptyDOMElement();
  });
});

describe("StoreConfigProvider", () => {
  function Probe() {
    return <p>{useStoreConfig()?.support_phone ?? "no settings"}</p>;
  }

  it("hands the settings to the components below it", () => {
    render(
      <StoreConfigProvider config={CONFIG}>
        <Probe />
      </StoreConfigProvider>,
    );
    expect(screen.getByText("+234 800 000 0000")).toBeInTheDocument();
  });

  it("gives null without settings", () => {
    render(
      <StoreConfigProvider config={null}>
        <Probe />
      </StoreConfigProvider>,
    );
    expect(screen.getByText("no settings")).toBeInTheDocument();
  });
});

describe("the footer", () => {
  it("shows the configured phone and email as links", () => {
    render(<Footer config={CONFIG} />);

    expect(screen.getByRole("link", { name: "+234 800 000 0000" })).toHaveAttribute("href", "tel:+2348000000000");
    expect(screen.getByRole("link", { name: "office@example.com" })).toHaveAttribute(
      "href",
      "mailto:office@example.com",
    );
    expect(screen.getByText("A configured address")).toBeInTheDocument();
  });
});
