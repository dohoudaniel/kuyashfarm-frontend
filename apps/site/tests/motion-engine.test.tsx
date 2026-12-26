import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

/**
 * The animation library's small build (A4 FSEC-3).
 *
 * `motion.div` brings the whole library to every page: dragging, layout
 * animation and more that nothing here uses. `m.div` is the same component
 * with the engine handed to it once, by `LazyMotion`, so the page carries only
 * the parts in use. Without a `LazyMotion` above it an `m.div` never leaves its
 * starting state, which for most of these is invisible.
 */

const ROOT = path.resolve(__dirname, "../../..");

function sources(folder: string): string[] {
  return readdirSync(path.join(ROOT, folder), { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file) && !/(^|\/)(node_modules|\.next|tests|e2e)\//.test(file))
    .map((file) => path.join(folder, file));
}

vi.mock("@kuyash/auth/AuthContext", () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: () => ({ user: null, isAuthenticated: false, isLoading: false }),
}));
vi.mock("@/components/chat/ChatWidget", () => ({ ChatWidget: () => null }));

vi.mock("@kuyash/api/catalogue", () => ({ listProducts: () => Promise.resolve({ results: [] }) }));
vi.mock("@kuyash/site-kit/showcase/service/ServicePage", async () => {
  const { m } = await import("framer-motion");
  return {
    ServicePage: () => (
      <m.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.05 }}>
        The service page
      </m.p>
    ),
  };
});

describe("the animation library", () => {
  it("is used through its small build everywhere", () => {
    const whole = [...sources("apps/site"), ...sources("packages")].filter((file) => {
      const imports = readFileSync(path.join(ROOT, file), "utf8").matchAll(/import \{([^}]*)\} from "framer-motion"/g);
      return [...imports].some(([, names]) => names!.split(",").some((name) => name.trim() === "motion"));
    });
    expect(whole).toEqual([]);
  });

  it("still plays on the site", async () => {
    const { ClientProviders } = await import("@/components/providers/ClientProviders");
    const { PageTransition } = await import("@/components/layout/PageTransition");
    const { m } = await import("framer-motion");
    render(
      <ClientProviders>
        <PageTransition>
          <m.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.05 }}>
            Shown
          </m.p>
        </PageTransition>
      </ClientProviders>,
    );
    await waitFor(() => expect(screen.getByText("Shown")).toHaveStyle({ opacity: "1" }));
  });

  it("still plays in the back office's preview, where the site's providers are not", async () => {
    const { ServicePreview } = await import("@kuyash/site-kit/showcase/service/ServicePreview");
    render(<ServicePreview record={{ slug: "poultry", kind: "SERVICE" } as never} />);
    await waitFor(() => expect(screen.getByText("The service page")).toHaveStyle({ opacity: "1" }));
  });
});
