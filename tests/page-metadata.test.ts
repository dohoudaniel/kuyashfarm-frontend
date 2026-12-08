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
    // A dynamic route ([slug]) builds its metadata per slug; the project
    // pages' titles and descriptions are pinned in tests/showcase-projects.test.tsx.
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("["))
    .filter((entry) => existsSync(join(ROOT, section, entry.name, "page.tsx")))
    .map((entry) => `${section}/${entry.name}`);
}

type Meta = { title?: unknown; description?: unknown };

// No API in unit tests: places resolve to their built-in files.
process.env.SITE_PHOTOS_SOURCE = "builtin";

async function metadataOf(route: string) {
  for (const file of ["layout.tsx", "page.tsx"]) {
    const path = join(ROOT, route, file);
    if (!existsSync(path)) continue;
    // A layout whose share card is a site photograph place (CMS-8) builds its
    // metadata in `generateMetadata`; read either form.
    const mod = (await import(path)) as {
      metadata?: Meta;
      generateMetadata?: () => Promise<Meta>;
    };
    const metadata = mod.metadata ?? (await mod.generateMetadata?.());
    if (metadata) return metadata;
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
