import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Tailwind builds an app's CSS from the classes it finds, and it only looks in
 * the app's own folder and the folders `globals.css` names with `@source`.
 * When SA-2 moved the back-office screens into a package, the site's CSS lost
 * every class only those screens used, with no error anywhere: the build was
 * green and the CSS 12 KB short. Every package with markup must be listed.
 */

const PACKAGES = join(__dirname, "..", "..", "..", "packages");
const CSS = readFileSync(join(PACKAGES, "theme", "globals.css"), "utf8");

function hasMarkup(dir: string): boolean {
  return readdirSync(dir).some((entry) => {
    if (entry === "node_modules") return false;
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? hasMarkup(path) : entry.endsWith(".tsx");
  });
}

describe("Tailwind's sources", () => {
  it("name every package that has markup", () => {
    const listed = [...CSS.matchAll(/@source\s+"\.\.\/([^"]+)"/g)].map((match) => match[1]);
    const withMarkup = readdirSync(PACKAGES).filter(
      (name) => name !== "theme" && statSync(join(PACKAGES, name)).isDirectory() && hasMarkup(join(PACKAGES, name)),
    );
    expect(withMarkup).toEqual(expect.arrayContaining(["ui", "site-kit", "backoffice"]));
    expect(listed.sort()).toEqual(expect.arrayContaining(withMarkup.sort()));
  });
});
