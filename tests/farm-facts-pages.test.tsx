import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { StoreConfig } from "@/lib/api/types";
import { farmFacts } from "@/lib/facts";

/**
 * The pages that used to type the farm's size or division count read the
 * facts instead (HN-5), and read well when a fact is not set: the share
 * image, the sign-in and register panel, the academy and /about.
 */

const motionTags = new Map<string, (props: Record<string, unknown>) => unknown>();
vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: unknown }) => children,
  useInView: () => true,
  motion: new Proxy(
    {},
    {
      get: (_target, tag: string) => {
        if (!motionTags.has(tag)) motionTags.set(tag, (props: Record<string, unknown>) => props.children);
        return motionTags.get(tag);
      },
    },
  ),
}));

const storeConfig = vi.fn();
vi.mock("@/lib/api/store-config", () => ({ storeConfig: () => storeConfig() }));

// Satori is not needed to know what the card says: keep the element tree.
vi.mock("next/og", () => ({
  ImageResponse: class {
    constructor(public element: ReactElement) {}
  },
}));

const { StoreConfigProvider } = await import("@/components/contact/StoreConfigContext");
const { AuthShell } = await import("@/components/auth/AuthShell");
const { AcademyStats } = await import("@/app/academy/sections/AcademyStats");
const { AcademyHero } = await import("@/app/academy/sections/AcademyHero");
const { AboutClient } = await import("@/app/about/AboutClient");
const { default: OpengraphImage } = await import("@/app/opengraph-image");

const WITH = {
  farm_facts: { farm_size_hectares: "56.00", area_in_use_hectares: "25.50", team_size: 65, screen_houses: 13 },
} as StoreConfig;
const WITHOUT = {
  farm_facts: { farm_size_hectares: null, area_in_use_hectares: null, team_size: null, screen_houses: null },
} as StoreConfig;

beforeEach(() => {
  vi.stubEnv("SITE_PHOTOS_SOURCE", "builtin");
});

describe("the share image", () => {
  async function card(config: StoreConfig | null) {
    storeConfig.mockResolvedValue(config);
    const response = (await OpengraphImage()) as unknown as { element: ReactElement };
    return render(response.element).container.textContent;
  }

  it("names the farm's size when it is set", async () => {
    expect(await card(WITH)).toContain("From our own 56-hectare farm in Uke Karu.");
  });

  it("renders without facts, or without the settings at all", async () => {
    for (const config of [WITHOUT, null]) {
      const text = await card(config);
      expect(text).toContain("From our own farm in Uke Karu.");
      expect(text).not.toMatch(/acre|hectare/);
    }
  });
});

describe("the sign-in and register panel", () => {
  function panel(config: StoreConfig | null) {
    return render(
      <StoreConfigProvider config={config}>
        <AuthShell eyebrow="E" headline="H" highlight="x" points={[]}>
          <p>form</p>
        </AuthShell>
      </StoreConfigProvider>,
    ).container.textContent;
  }

  it("uses the farm's size from the facts", () => {
    expect(panel(WITH)).toContain("A 56-hectare working farm in Uke Karu, Nasarawa State");
  });

  it("reads well without it", () => {
    const text = panel(WITHOUT);
    expect(text).toContain("A working farm in Uke Karu, Nasarawa State");
    expect(text).not.toMatch(/acre|hectare/);
  });
});

describe("the academy", () => {
  it("shows the farm facts and the programme count it is given", () => {
    render(<AcademyStats facts={farmFacts(WITH)} programmeCount={8} />);
    for (const value of ["56", "13", "65", "8"]) expect(screen.getByText(value)).toBeInTheDocument();
    expect(screen.getByText("Programmes")).toBeInTheDocument();
    expect(screen.queryByText(/acres/i)).toBeNull();
  });

  it("leaves out a stat whose number is not known", () => {
    const { container } = render(<AcademyStats facts={farmFacts(WITHOUT)} programmeCount={0} />);
    expect(container.textContent).not.toMatch(/hectares|screen houses|programmes|people/i);
  });

  it("describes the campus with or without its size", () => {
    const withSize = render(
      <StoreConfigProvider config={WITH}>
        <AcademyHero />
      </StoreConfigProvider>,
    ).container.textContent;
    expect(withSize).toContain("on our 56-hectare working farm in Uke Karu, Nasarawa State");
    expect(withSize).toContain("56 hectares");
    expect(withSize).not.toMatch(/acre/);

    const without = render(
      <StoreConfigProvider config={WITHOUT}>
        <AcademyHero />
      </StoreConfigProvider>,
    ).container.textContent;
    expect(without).toContain("on our working farm in Uke Karu, Nasarawa State");
    expect(without).not.toMatch(/acre|hectare/);
  });
});

describe("/about", () => {
  // AB-7: the pull-stat row ("Farm land", "Divisions") is gone; the story
  // names the farm's size from the facts instead.
  const contact = { address: "", opening_hours: "", support_phone: "", support_email: "", whatsapp_number: "", map_url: "" };

  it("names the farm's size from the facts", () => {
    const { container } = render(<AboutClient config={{ ...WITH, ...contact } as StoreConfig} />);
    expect(container.textContent).toContain("our 56-hectare working farm");
    expect(container.textContent).not.toMatch(/divisions|enterprises/i);
  });

  it("reads well without it", () => {
    const { container } = render(<AboutClient config={{ ...WITHOUT, ...contact } as StoreConfig} />);
    expect(container.textContent).toContain("our working farm");
    expect(container.textContent).not.toMatch(/hectare|acre|farm land|divisions|enterprises/i);
    expect(container.textContent).toContain("Nasarawa");
  });
});
