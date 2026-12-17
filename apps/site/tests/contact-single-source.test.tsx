import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { ComponentType } from "react";

import type { StoreConfig } from "@kuyash/api/types";

/**
 * One source for the farm's contact details: the store settings (D-07).
 *
 * The design audit of 7 December 2026 found three: `support_email` and
 * `support_phone` from `/config/`, a Gmail address typed into a dozen pages,
 * and two phone numbers typed into five, one of them the placeholder-looking
 * `+234 802 002 0000`. None of the typed ones was a link a phone could tap.
 *
 * Now every page reads the store settings, an empty setting shows nothing,
 * and phones and emails go through one helper so they are all `tel:` and
 * `mailto:` links formatted the same way.
 */

const motionTags = new Map<string, (props: Record<string, unknown>) => unknown>();
vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: unknown }) => children,
  useInView: () => false,
  motion: new Proxy(
    {},
    {
      get: (_target, tag: string) => {
        if (!motionTags.has(tag)) {
          motionTags.set(tag, (props: Record<string, unknown>) => props.children);
        }
        return motionTags.get(tag);
      },
    },
  ),
}));

const { StoreConfigProvider } = await import("@kuyash/site-kit/contact/StoreConfigContext");

const ROOT = join(__dirname, "..");

/** Public UI. Tests, the back office and the legal pages are out of scope. */
const SCANNED = ["app", "components", "lib/data", "../../packages/ui", "../../packages/site-kit", "../../packages/backoffice"];
// `site-kit/lib` holds contact.ts (the one source) and validation messages, as
// the site's `lib/` did before SA-2; neither was scanned then.
const EXCLUDED = ["app/admin", "../../packages/backoffice", "app/privacy", "app/terms", "app/cookies", "../../packages/site-kit/lib"];

function sources(dir: string): string[] {
  return readdirSync(join(ROOT, dir)).flatMap((entry) => {
    const path = join(dir, entry);
    if (EXCLUDED.includes(path)) return [];
    if (statSync(join(ROOT, path)).isDirectory()) return sources(path);
    return /\.(ts|tsx)$/.test(entry) ? [path] : [];
  });
}

/**
 * Lines that may mention an address without it being a contact detail:
 * comments, and the example text inside an empty form field.
 */
function isExempt(line: string): boolean {
  const trimmed = line.trim();
  return (
    trimmed.startsWith("//") ||
    trimmed.startsWith("*") ||
    trimmed.startsWith("/*") ||
    /placeholder/i.test(line)
  );
}

const EMAIL = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i;
/** +234 or a local 0[789][01] mobile number, with or without spaces. */
const PHONE = /(\+234[\s-]?\d{2,3}[\s-]?\d{3}[\s-]?\d{4}|\b0[789][01]\d[\s-]?\d{3}[\s-]?\d{4}\b)/;
/** Street addresses DESIGN typed into the project pages. */
const STREET = /New Karshi Road|Jangwe Village|Zangye Village|Setrocco Yard/i;

describe("contact details in the public pages' source", () => {
  const files = SCANNED.flatMap(sources);

  it("finds the files it is meant to scan", () => {
    expect(files).toContain("../../packages/site-kit/projects/ProjectTemplate.tsx");
    expect(files).toContain("components/layout/Footer.tsx");
    expect(files.some((file) => file.startsWith("app/privacy"))).toBe(false);
  });

  it("types no email address, phone number or street address", () => {
    const found = files.flatMap((file) =>
      readFileSync(join(ROOT, file), "utf8")
        .split("\n")
        .flatMap((line, i) =>
          !isExempt(line) && (EMAIL.test(line) || PHONE.test(line) || STREET.test(line))
            ? [`${relative(ROOT, join(ROOT, file))}:${i + 1}: ${line.trim()}`]
            : [],
        ),
    );

    expect(found).toEqual([]);
  });

  it("builds every tel: link with the shared helper", () => {
    const handRolled = files.filter(
      (file) => file !== "../../packages/site-kit/lib/contact.ts" && /`tel:\$\{/.test(readFileSync(join(ROOT, file), "utf8")),
    );
    // The driver screen dials a customer's number from an order, not the farm's.
    expect(handRolled.filter((file) => file !== "../../packages/backoffice/driver/DriverClient.tsx")).toEqual([]);
  });
});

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

/**
 * A service page as the one template draws it (Phase 7 step 4, SP-4): the
 * route is a Server Component that fetches, so the test draws its template.
 */
async function servicePage(slug: string): Promise<{ default: ComponentType }> {
  const { ServiceTemplate } = await import("@kuyash/site-kit/showcase/service/ServiceTemplate");
  const { serviceView } = await import("@kuyash/site-kit/showcase/service/view");
  const { builtInService } = await import("@kuyash/site-kit/data/services-builtin");
  const view = serviceView(slug, null, builtInService(slug), null);
  return { default: () => <ServiceTemplate view={view} products={[]} /> };
}

/** A project page: one template since SP-3/SP-6, drawn from its built-in content. */
function project(slug: string): () => Promise<{ default: ComponentType }> {
  return async () => {
    const { ProjectTemplate } = await import("@kuyash/site-kit/projects/ProjectTemplate");
    const { projectView } = await import("@kuyash/site-kit/projects/content");
    const view = projectView(slug, null)!;
    return { default: () => <ProjectTemplate view={view} /> };
  };
}

const PAGES: [string, () => Promise<{ default: ComponentType }>][] = [
  ["slaughter house", project("slaughter-house")],
  ["water factory", project("water-factory")],
  ["soap and tissue factory", project("soap-tissue-factory")],
  ["palm oil refinery", project("palm-oil-refinery")],
  ["fish farming", () => servicePage("fish-farming")],
  ["livestock", () => servicePage("livestock")],
  ["poultry", () => servicePage("poultry")],
];

function renderWith(Page: ComponentType, config: StoreConfig | null) {
  return render(
    <StoreConfigProvider config={config}>
      <Page />
    </StoreConfigProvider>,
  );
}

describe.each(PAGES)("the %s page", (_name, load) => {
  it("shows no contact details of its own when the settings are unavailable", async () => {
    const { container } = renderWith((await load()).default, null);

    expect(container.textContent).not.toMatch(EMAIL);
    expect(container.textContent).not.toMatch(PHONE);
    expect(container.querySelector('a[href^="mailto:"], a[href^="tel:"]')).toBeNull();
  });
});

// Every project page now has the contact band, so all four are checked.
describe.each(PAGES)(
  "the %s page with settings",
  (_name, load) => {
    it("shows the configured phone as a tel: link and email as a mailto: link", async () => {
      renderWith((await load()).default, CONFIG);

      const phones = screen.getAllByRole("link", { name: "+234 800 000 0000" });
      phones.forEach((link) => expect(link).toHaveAttribute("href", "tel:+2348000000000"));
      const emails = screen.getAllByRole("link", { name: "office@example.com" });
      emails.forEach((link) => expect(link).toHaveAttribute("href", "mailto:office@example.com"));
    });
  },
);

describe("the slaughter house page", () => {
  it("no longer shows the placeholder number", async () => {
    const Page = (await project("slaughter-house")()).default;
    const { container } = renderWith(Page, CONFIG);

    expect(container.textContent).not.toMatch(/802 002/);
  });
});

// The project template's band: the contact form always (it posts to the API,
// so it always reaches someone), and the configured address beside it.
describe("a project's enquiry", () => {
  it("writes to the configured address", async () => {
    const Page = (await project("soap-tissue-factory")()).default;
    renderWith(Page, CONFIG);

    expect(screen.getByRole("link", { name: "office@example.com" })).toHaveAttribute(
      "href",
      "mailto:office@example.com",
    );
    expect(screen.getByRole("link", { name: /send us a message/i })).toHaveAttribute("href", "/contact");
  });

  it("sends people to the contact form when no address is configured", async () => {
    const Page = (await project("soap-tissue-factory")()).default;
    const { container } = renderWith(Page, null);

    expect(screen.getByRole("link", { name: /send us a message/i })).toHaveAttribute("href", "/contact");
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull();
  });
});

// DESIGN's FAQ layout (owner, 17 December 2026) renamed the button "Ask us a
// question": there is no admissions team. It still writes to the store's address.
describe("the academy's Ask us a question button", () => {
  it("writes to the configured address, or opens the contact form", async () => {
    const { AcademyFAQ } = await import("@/app/academy/sections/AcademyFAQ");
    const { unmount } = renderWith(AcademyFAQ, CONFIG);
    expect(screen.getByRole("link", { name: "Ask us a question" })).toHaveAttribute(
      "href",
      "mailto:office@example.com",
    );
    unmount();

    renderWith(AcademyFAQ, null);
    expect(screen.getByRole("link", { name: "Ask us a question" })).toHaveAttribute("href", "/contact");
  });
});
