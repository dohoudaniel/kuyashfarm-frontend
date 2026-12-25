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
  // Empty since Phase 7 step 5 (AB-8): the guard covers every file.
];

/**
 * The one exception, for one folder: the words of the seven designed service
 * pages. The owner chose, on 25 December 2026, to publish Ejiro's text there
 * exactly as Ejiro wrote it, "premium", "IoT" and
 * the rest included. It covers the data files
 * only; the pages' markup, and every other file, stay under the rule. The last
 * test pins the folder and what the rule still catches beside it.
 */
const OWNER_APPROVED_COPY = "../../packages/site-kit/data/service-pages/";

const isOwnerApproved = (path: string) => path.startsWith(OWNER_APPROVED_COPY);

function sourceFiles(): { path: string; text: string }[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.tsx?$/.test(entry)) out.push(path);
    }
  };
  for (const dir of ["app", "components", "lib", "../../packages/api", "../../packages/auth", "../../packages/theme", "../../packages/ui", "../../packages/site-kit", "../../packages/backoffice"]) walk(join(ROOT, dir));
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
    expect(
      offenders()
        .filter((o) => !allowed.has(o.path) && !isOwnerApproved(o.path))
        .map((o) => o.line),
    ).toEqual([]);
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

  it("has no allowlist: the guard covers every file (AB-8)", () => {
    expect(ALLOWED).toEqual([]);
  });

  it("every allowlist entry still has a banned word, so stale entries are removed", () => {
    const files = new Set(offenders().map((o) => o.path));
    for (const { file } of ALLOWED) expect(files.has(file), file).toBe(true);
  });

  it("makes its one exception for the designed service pages' words and nothing near them", () => {
    expect(OWNER_APPROVED_COPY).toBe("../../packages/site-kit/data/service-pages/");
    const inFolder = readdirSync(join(ROOT, OWNER_APPROVED_COPY));
    // Data only: a component here would escape the rule.
    expect(inFolder.filter((name) => !name.endsWith(".ts"))).toEqual([]);
    // Still caught: the pages' markup, the template's own text and the rest of the data.
    for (const path of [
      "../../packages/site-kit/showcase/service/designs/Poultry.tsx",
      "../../packages/site-kit/showcase/service/ServiceTemplate.tsx",
      "../../packages/site-kit/data/services-builtin.ts",
      "../../packages/site-kit/data/service-pages.ts",
      "app/services/[slug]/page.tsx",
    ]) {
      expect(isOwnerApproved(path), path).toBe(false);
    }
  });
});
