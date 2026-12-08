import { expect, test, type Page } from "@playwright/test";

import { photoTexts } from "./photo-contrast";
import { PUBLIC_ROUTES } from "./routes";

/**
 * Text on photographs meets 4.5:1, or 3:1 when large (Phase 7 step 7, VR-3).
 * Every public page, every service and project page, and each slide of the
 * home hero, at a phone's width and a computer's.
 */

test.describe.configure({ timeout: 600_000 });

const SERVICES = [
  "poultry",
  "livestock",
  "fish-farming",
  "crop-vegetable-production",
  "palm-oil-production",
  "groundnut-oil-production",
  "paper-crate-manufacturing",
];
const PROJECTS = ["water-factory", "palm-oil-refinery", "slaughter-house", "soap-tissue-factory"];

const PAGES = [
  ...new Set([...PUBLIC_ROUTES, ...SERVICES.map((s) => `/services/${s}`), ...PROJECTS.map((p) => `/projects/${p}`)]),
];

async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
  // Entrance fades: text mid-fade is not the text a visitor reads.
  await page.waitForTimeout(1200);
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((a) => a.playState !== "running" || a.effect?.getComputedTiming().iterations === Infinity),
  );
}

function failures(path: string, found: Awaited<ReturnType<typeof photoTexts>>): string[] {
  return found.filter((t) => t.ratio < t.required).map((t) => `${path}: ${t.label} is ${t.ratio}:1, needs ${t.required}:1`);
}

test.describe("the measurement itself", () => {
  const PAGE = (photo: string, text: string) => `
    <section style="position: relative; width: 600px; height: 300px">
      <img alt="" src="data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='600' height='300'><rect width='600' height='300' fill='${photo}'/></svg>`)}"
        style="position: absolute; inset: 0; width: 100%; height: 100%">
      <h1 style="position: relative; color: ${text}; font-size: 16px; font-weight: 400">Fresh from the farm</h1>
    </section>`;

  test("fails white text on a light photograph", async ({ page }) => {
    await page.setContent(PAGE("#eeeeee", "#ffffff"));
    const [found] = await photoTexts(page);
    expect(found!.ratio).toBeLessThan(1.2);
    expect(found!.required).toBe(4.5);
  });

  test("passes white text on a dark photograph, and skips text on a solid panel", async ({ page }) => {
    await page.setContent(PAGE("#1a1a1a", "#ffffff"));
    const [found] = await photoTexts(page);
    expect(found!.ratio).toBeGreaterThan(15);

    await page.setContent(
      PAGE("#eeeeee", "#ffffff").replace(
        "<h1",
        "<div style='position: relative; background: #1a1a1a'><h1",
      ).replace("</h1>", "</h1></div>"),
    );
    expect(await photoTexts(page)).toEqual([]);
  });

  test("reads modern colour syntax: white at 70% written as oklab", async ({ page }) => {
    await page.setContent(PAGE("#1a1a1a", "oklab(1 0 0 / 0.7)"));
    const [found] = await photoTexts(page);
    expect(found!.ratio).toBeGreaterThan(7);
  });

  test("skips text beside a photograph rather than on it", async ({ page }) => {
    await page.setContent(`
      <section style="position: relative; display: grid; grid-template-columns: 1fr 1fr; width: 800px; height: 400px">
        <p style="color: #55635a; font-size: 16px">Dark text on the page, left of the photo.</p>
        <div style="position: relative">
          <img alt="" style="position: absolute; inset: 0; width: 100%; height: 100%"
            src="data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='400' height='400'><rect width='400' height='400' fill='#111111'/></svg>`)}">
        </div>
      </section>`);
    expect(await photoTexts(page)).toEqual([]);
  });

  test("hides gradient text too, so it is not taken for the background", async ({ page }) => {
    // "Knowledge that grows": the box of the white words took in the gradient
    // word, which a transparent colour does not hide (WebKit, /blog, 390 px).
    // The white words wrap onto two lines, so their box spans the line the
    // gradient word sits on, as the blog's heading does on a phone.
    await page.setContent(
      PAGE("#1a1a1a", "#ffffff")
        .replace("font-size: 16px", "font-size: 48px; width: 260px")
        .replace(
          "Fresh from the farm",
          `Knowledge that <span style="color: transparent; -webkit-background-clip: text; background-clip: text; background-image: linear-gradient(#f5e6b8, #f5e6b8)">grows</span>`,
        ),
    );
    const found = await photoTexts(page);
    expect(found.map((t) => t.ratio).every((ratio) => ratio > 15), JSON.stringify(found)).toBe(true);
  });

  test("measures the text, not the light border of the button around it", async ({ page }) => {
    await page.setContent(
      PAGE("#1a1a1a", "#ffffff").replace(
        /<h1 style="([^"]*)">([^<]*)<\/h1>/,
        `<a href="#" style="$1; display: inline-block; padding: 12px 24px; border: 2px solid #eeeeee">$2</a>`,
      ),
    );
    const [found] = await photoTexts(page);
    expect(found!.ratio).toBeGreaterThan(15);
  });
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test.describe(`text on photographs at ${viewport.width} px`, () => {
    test.use({ viewport });

    test("meets its contrast on every page", async ({ page }) => {
      const found: string[] = [];
      for (const path of PAGES) {
        await page.goto(path);
        await settle(page);
        found.push(...failures(path, await photoTexts(page)));
      }
      expect(found, found.join("\n")).toEqual([]);
    });

    test("meets it on every slide of the home hero", async ({ page }) => {
      await page.goto("/");
      await settle(page);
      await page.getByRole("button", { name: /pause slideshow/i }).click();
      const dots = page.getByRole("button", { name: /^Go to slide \d+$/ });
      const found: string[] = [];
      for (let i = 0; i < (await dots.count()); i++) {
        await dots.nth(i).click();
        await settle(page);
        found.push(...failures(`/ slide ${i + 1}`, await photoTexts(page)));
      }
      expect(found, found.join("\n")).toEqual([]);
    });
  });
}
