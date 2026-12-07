import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Every service and project page has its own title and description (launch
 * checklist E: "page titles and descriptions set").
 *
 * These pages are client components, which cannot export metadata, so each
 * has a layout that does. /services/paper-crate-manufacturing had none and
 * fell back to the site's default title (found while checking the
 * checklist, Phase 5).
 */

const ROOT = join(__dirname, "..", "app");

function routes(section: string): string[] {
  return readdirSync(join(ROOT, section), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(ROOT, section, entry.name, "page.tsx")))
    .map((entry) => `${section}/${entry.name}`);
}

async function metadataOf(route: string) {
  for (const file of ["layout.tsx", "page.tsx"]) {
    const path = join(ROOT, route, file);
    if (!existsSync(path)) continue;
    const mod = (await import(path)) as { metadata?: { title?: unknown; description?: unknown } };
    if (mod.metadata) return mod.metadata;
  }
  return undefined;
}

describe.each([...routes("services"), ...routes("projects")])("/%s", (route) => {
  it("sets its own title and description", async () => {
    const metadata = await metadataOf(route);
    expect(metadata?.title, `${route} title`).toBeTruthy();
    expect(metadata?.description, `${route} description`).toBeTruthy();
  });
});
