import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { hydrated } from "./hydrated";
import { ADMIN, signIn } from "./staff";

/**
 * Writing a post with the visual editor (spec 20).
 *
 * Staff write a heading, bold words, a link, a list and an uploaded picture,
 * publish, and the public article shows each as its own element. Run at a
 * phone's width and a computer's, in Chromium and WebKit. axe checks the
 * editor and the article.
 *
 * Test-only account on a local API; never a real person's.
 */

test.use({ contextOptions: { reducedMotion: "reduce" } });

// An 8×6 green PNG: the server checks the bytes, so it must be a real one.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAGCAIAAABxZ0isAAAAEUlEQVR4nGPQqzXCihgGUgIAJFopcWysNWAAAAAASUVORK5CYII=",
  "base64",
);

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function noSeriousViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  const blocking = results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
  expect(blocking).toEqual([]);
}

function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-");
}

async function writeAndPublish(page: Page, title: string) {
  await signIn(page, ADMIN, "/admin/blog");
  await page.getByRole("button", { name: "Write a post" }).click();

  // The writing area belongs to ProseMirror, not React; wait on the form.
  await (await hydrated(page.getByLabel(/^Title/))).fill(title);
  const editor = page.getByRole("textbox", { name: "Content" });
  await expect(editor).toBeVisible();
  await page.getByLabel(/^Excerpt/).fill("Why we start every season with the ground under the crop.");
  await page.getByLabel(/^Author(?!.s role)/).fill("Farm team");

  const toolbar = page.getByRole("toolbar", { name: "Formatting" });
  await editor.click();
  await toolbar.getByRole("button", { name: "Heading", exact: true }).click();
  await page.keyboard.type("Why soil comes first");
  await page.keyboard.press("Enter");

  await page.keyboard.type("Healthy soil holds ");
  await toolbar.getByRole("button", { name: "Bold", exact: true }).click();
  await expect(toolbar.getByRole("button", { name: "Bold", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.type("twice");
  await toolbar.getByRole("button", { name: "Bold", exact: true }).click();
  await page.keyboard.type(" the water. Book at ");

  // A link with nothing selected inserts its address as the linked words.
  await toolbar.getByRole("button", { name: "Link", exact: true }).click();
  await page.getByLabel("Link address").fill("/academy");
  await page.getByRole("button", { name: "Apply link" }).click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");

  await toolbar.getByRole("button", { name: "Bulleted list", exact: true }).click();
  await page.keyboard.type("Compost");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Cover crops");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");

  await page.getByLabel("Choose a picture for the post").setInputFiles({
    name: "maize.png",
    mimeType: "image/png",
    buffer: PNG,
  });
  await page.getByLabel(/Describe the picture/).fill("Young maize at Uke Karu");
  await page.getByLabel(/Caption/).fill("Planted in May.");
  await page.getByRole("button", { name: "Insert picture" }).click();
  await expect(editor.getByRole("img", { name: "Young maize at Uke Karu" })).toBeVisible({ timeout: 20_000 });

  await noSeriousViolations(page);

  await page.getByRole("button", { name: "Save and publish now" }).click();
  await expect(page.getByRole("button", { name: `Edit ${title}` })).toBeVisible({ timeout: 20_000 });
}

async function checkArticle(page: Page, title: string) {
  await page.goto(`/blog/${slugify(title)}`);
  const article = page.locator("article");

  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible({ timeout: 20_000 });
  await expect(article.getByRole("heading", { level: 2, name: "Why soil comes first" })).toBeVisible();
  await expect(article.locator("strong", { hasText: "twice" })).toBeVisible();
  await expect(article.getByRole("link", { name: "/academy" })).toHaveAttribute("href", "/academy");
  await expect(article.locator("ul li")).toHaveText(["Compost", "Cover crops"]);
  await expect(article.getByRole("img", { name: "Young maize at Uke Karu" })).toBeVisible();
  await expect(article.locator("figcaption")).toHaveText("Planted in May.");

  await noSeriousViolations(page);
}

test.describe("the blog editor on a computer", () => {
  test("a post written visually shows each part on the public page", async ({ page }, info) => {
    test.setTimeout(180_000);
    const title = `Soil first, computer ${info.project.name} ${Date.now()}`;
    await writeAndPublish(page, title);
    await checkArticle(page, title);
  });
});

test.describe("the blog editor on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: false, hasTouch: true });

  test("the toolbar wraps and a post can still be written", async ({ page }, info) => {
    test.setTimeout(180_000);
    const title = `Soil first, phone ${info.project.name} ${Date.now()}`;
    await writeAndPublish(page, title);

    // Every tool stayed inside the screen's width.
    await page.getByRole("button", { name: `Edit ${title}` }).click();
    const toolbar = page.getByRole("toolbar", { name: "Formatting" });
    await expect(toolbar).toBeVisible();
    for (const button of await toolbar.getByRole("button").all()) {
      const box = await button.boundingBox();
      expect(box && box.x >= 0 && box.x + box.width <= 390).toBe(true);
    }

    await checkArticle(page, title);
  });
});
