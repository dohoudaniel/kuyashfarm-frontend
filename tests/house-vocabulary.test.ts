import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The house voice (Phase 7 step 4, SP-5 and SP-9; audit §6.8): no "premium",
 * "world-class", "ecosystem", "thriving", "cutting-edge", "IoT" or
 * "AI-powered" in anything a visitor reads. Say the specific fact instead.
 *
 * Checks string literals (labels, metadata, alt text, data files) and JSX
 * text under `app/`, `components/` and `lib/`, as `tests/cart-wording.test.ts`
 * does for "basket". Comments and identifiers are not checked.
 */

const ROOT = process.cwd();

const BANNED = /\b(premium|world-class|ecosystems?|thriving|cutting-edge|ai-powered)\b|\bIoT\b/i;

/**
 * Pages other steps rebuild, which still say these words. Each entry is a
 * file and the step that clears it; when that step lands, its entries go
 * (the last test fails on an entry that no longer matches anything).
 */
const ALLOWED: { file: string; why: string }[] = [
  // projects: SP-6 (other agent)
  { file: "app/projects/slaughter-house/page.tsx", why: "projects: SP-6 (other agent)" },
  { file: "app/projects/soap-tissue-factory/page.tsx", why: "projects: SP-6 (other agent)" },
  { file: "app/projects/water-factory/page.tsx", why: "projects: SP-6 (other agent)" },
  // academy/about: step 5
  { file: "app/about/AboutClient.tsx", why: "academy/about: step 5" },
  { file: "app/academy/sections/LearningExperience.tsx", why: "academy/about: step 5" },
  { file: "app/academy/sections/WhyAcademy.tsx", why: "academy/about: step 5" },
  { file: "lib/data/academy.ts", why: "academy/about: step 5" },
];

function sourceFiles(): { path: string; text: string }[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.tsx?$/.test(entry)) out.push(path);
    }
  };
  for (const dir of ["app", "components", "lib"]) walk(join(ROOT, dir));
  return out
    .filter((path) => !path.endsWith("schema.d.ts"))
    .map((path) => relative(ROOT, path).replaceAll("\\", "/"))
    .map((path) => ({ path, text: readFileSync(join(ROOT, path), "utf8") }));
}

/** The source with comments blanked out, keeping line numbers. */
function withoutComments(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, " "))
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, (block) => block.replace(/[^\n]/g, " "))
    .replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

/** Visible text on a line: quoted strings, JSX text after a tag, and a line of bare JSX text. */
function visible(line: string): string[] {
  const quoted = [...line.matchAll(/"([^"\n]*)"|'([^'\n]*)'|`([^`\n]*)`/g)].map((m) => m[1] ?? m[2] ?? m[3] ?? "");
  const jsx = [...line.matchAll(/>([^<>{}]+)(?=<|\{|$)/g)].map((m) => m[1]!);
  const bare = /^\s*[^=(){};<>"'`/*]+$/.test(line) ? [line] : [];
  return [...quoted, ...jsx, ...bare];
}

function offenders(): { path: string; line: string }[] {
  const found: { path: string; line: string }[] = [];
  for (const { path, text } of sourceFiles()) {
    withoutComments(text)
      .split("\n")
      .forEach((line, i) => {
        if (visible(line).some((piece) => BANNED.test(piece))) found.push({ path, line: `${path}:${i + 1}: ${line.trim()}` });
      });
  }
  return found;
}

describe("the house vocabulary", () => {
  it("nothing a visitor reads says premium, world-class, ecosystem, thriving, cutting-edge, IoT or AI-powered", () => {
    const allowed = new Set(ALLOWED.map((a) => a.file));
    expect(offenders().filter((o) => !allowed.has(o.path)).map((o) => o.line)).toEqual([]);
  });

  it("catches a label, JSX text, a data string and a template", () => {
    const samples = [
      '<p className="x">Premium farm products</p>',
      '  title: "World-class training",',
      "`An ${adjective} ecosystem`",
      "          Systems that keep every fish thriving",
      '{ title: "IoT sensors" }',
      "<span>AI-powered growth models</span>",
      "description: 'Cutting-edge technology',",
    ];
    for (const line of samples) expect(visible(line).some((piece) => BANNED.test(piece)), line).toBe(true);
  });

  it("ignores comments, identifiers and words that merely contain a banned one", () => {
    expect(offenders().map((o) => o.line).join("\n")).not.toMatch(/\/\/.*premium/i);
    for (const line of ["const premiumTier = 1;", "<p>An idiot and a patriot, biotic and chaotic</p>"]) {
      expect(visible(line).some((piece) => BANNED.test(piece)), line).toBe(false);
    }
  });

  it("every allowlist entry still has a banned word, so stale entries are removed", () => {
    const files = new Set(offenders().map((o) => o.path));
    for (const { file } of ALLOWED) expect(files.has(file), file).toBe(true);
  });
});
