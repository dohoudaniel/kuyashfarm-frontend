import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Every back-office delete asks first (BF-1, `product-docs/16_FINDINGS_SPEC.md`).
 *
 * Seven deletes once went through on one tap: a category, a distributor tier,
 * a state, a shipping rule, an instructor, a bulk-price tier and a showcase
 * photograph. Every other delete already opened `ConfirmDialog`. This guard
 * fails on any `delete…(` or `remove…(` imported from the API layer (`@kuyash/api`, or the
 * site's own `@/lib/api`) that is not
 * reached through a confirm step.
 *
 * "Reached through a confirm step" means the call sits:
 *
 * - inside a `ConfirmDialog`'s `onConfirm={…}`; or
 * - inside a named function every use of which is itself reached through a
 *   confirm step; or
 * - inside an `onDelete…={…}` / `onRemove…={…}` prop handed to a child, when
 *   every call of that prop, in any back-office file, is reached through a
 *   confirm step (the showcase editor asks before calling `onDeleteImage`).
 *
 * Inside any other event prop (`onClick={…}`) it is not.
 */

const ROOT = join(__dirname, "..");

function files(dirs: string[]): string[] {
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(tsx?|jsx?)$/.test(entry)) found.push(path);
    }
  };
  for (const dir of dirs) walk(join(ROOT, dir));
  return found;
}

/**
 * Source without comments, so a comment about a delete is not a call. Each
 * comment becomes spaces, keeping its line breaks, so line numbers still hold.
 */
function code(source: string): string {
  const blank = (text: string) => text.replace(/[^\n]/g, " ");
  return source
    .replace(/\/\*[\s\S]*?\*\//g, blank)
    .replace(/(^|[^:\\])(\/\/.*)$/gm, (_, before: string, comment: string) => before + blank(comment));
}

/** The index of the bracket that closes the one at `open`, or the end. */
function closing(source: string, open: number): number {
  const pair: Record<string, string> = { "{": "}", "(": ")" };
  const opener = source[open]!;
  const closer = pair[opener]!;
  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === opener) depth += 1;
    else if (source[index] === closer) {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return source.length;
}

type Span =
  | { kind: "confirm"; start: number; end: number }
  | { kind: "event"; name: string; start: number; end: number }
  | { kind: "function"; name: string; start: number; end: number; declaredAt: number };

/** Every `onX={…}` attribute value and every named function body. */
function spans(source: string): Span[] {
  const found: Span[] = [];

  for (const match of source.matchAll(/\b(on[A-Z]\w*)=\{/g)) {
    const start = match.index + match[0].length - 1;
    const end = closing(source, start);
    found.push(
      match[1] === "onConfirm" ? { kind: "confirm", start, end } : { kind: "event", name: match[1]!, start, end },
    );
  }

  for (const match of source.matchAll(/\bfunction\s+(\w+)\s*(?:<[^>]*>)?\s*\(/g)) {
    const paramsEnd = closing(source, match.index + match[0].length - 1);
    const start = source.indexOf("{", paramsEnd);
    if (start === -1) continue;
    found.push({ kind: "function", name: match[1]!, start, end: closing(source, start), declaredAt: match.index });
  }

  const arrow =
    /\b(?:const|let)\s+(\w+)\s*(?::[^=]+)?=\s*(?:useCallback\(\s*)?(?:async\s*)?(?:\([^)]*\)|\w+)\s*(?::[^=]*?)?=>\s*\{/g;
  for (const match of source.matchAll(arrow)) {
    const start = match.index + match[0].length - 1;
    found.push({ kind: "function", name: match[1]!, start, end: closing(source, start), declaredAt: match.index });
  }

  return found;
}

/** The innermost span around `at`, if any. */
function innermost(all: Span[], at: number): Span | undefined {
  return all
    .filter((span) => span.start < at && at < span.end)
    .sort((a, b) => b.start - a.start)[0];
}

/** Uses of a name, not its declaration and not an attribute or binding `name=`. */
function uses(source: string, name: string, declaredAt: number): number[] {
  return Array.from(source.matchAll(new RegExp(`\\b${name}\\b(?!\\s*=(?![=>]))`, "g")), (match) => match.index)
    .filter((index) => !/(?:function|const|let)\s+$/.test(source.slice(Math.max(0, index - 12), index)))
    .filter((index) => index !== declaredAt);
}

interface Verdict {
  /** Positions reached without a confirm, as `line: text`. */
  unconfirmed: string[];
  /** `onDelete…` props a delete was handed down through. */
  delegated: string[];
}

function lineOf(source: string, at: number): string {
  const line = source.slice(0, at).split("\n").length;
  const text = source.split("\n")[line - 1]!.trim();
  return `${line}: ${text}`;
}

/** Whether the use at `at` is reached through a confirm step. */
function judge(source: string, all: Span[], at: number, verdict: Verdict, seen: Set<string>): void {
  const span = innermost(all, at);
  if (!span) {
    verdict.unconfirmed.push(lineOf(source, at));
    return;
  }
  if (span.kind === "confirm") return;
  if (span.kind === "event") {
    if (/^on(?:Delete|Remove)/.test(span.name)) verdict.delegated.push(span.name);
    else verdict.unconfirmed.push(lineOf(source, at));
    return;
  }
  // A named function: every use of it must be confirmed, and it must have one.
  if (seen.has(span.name)) return;
  seen.add(span.name);
  const found = uses(source, span.name, span.declaredAt).filter((index) => !(span.start < index && index < span.end));
  if (found.length === 0) {
    verdict.unconfirmed.push(lineOf(source, at));
    return;
  }
  for (const index of found) judge(source, all, index, verdict, seen);
}

/** The delete and remove functions a file imports from the API layer. */
export function apiDeletes(source: string): string[] {
  const names: string[] = [];
  for (const match of code(source).matchAll(/import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*["'](?:@kuyash\/api|@\/lib\/api)[^"']*["']/g)) {
    for (const part of match[1]!.split(",")) {
      const [imported = "", local = imported] = part.trim().replace(/^type\s+/, "").split(/\s+as\s+/);
      if (/^(?:delete|remove)[A-Z]\w*$/.test(imported.trim())) names.push(local.trim());
    }
  }
  return names;
}

/** Calls of `names` in one file, judged. */
export function deleteCalls(source: string, names: string[]): Verdict {
  const clean = code(source);
  const all = spans(clean);
  const verdict: Verdict = { unconfirmed: [], delegated: [] };
  for (const name of names) {
    for (const match of clean.matchAll(new RegExp(`\\b${name}\\s*(?:\\?\\.)?\\(`, "g"))) {
      judge(clean, all, match.index, verdict, new Set());
    }
    // Handed to an event prop bare: `onClick={removeThing}`.
    for (const match of clean.matchAll(new RegExp(`\\b(on[A-Z]\\w*)=\\{\\s*${name}\\s*\\}`, "g"))) {
      if (match[1] !== name) verdict.unconfirmed.push(lineOf(clean, match.index));
    }
  }
  return verdict;
}

describe("the guard itself", () => {
  it("reads the delete and remove functions imported from the API layer", () => {
    const source = `import {\n  createTier,\n  deleteTier,\n  removeMember as drop,\n  type BulkTier,\n} from "@kuyash/api/admin";\nimport { deleteThing } from "./local";`;
    expect(apiDeletes(source)).toEqual(["deleteTier", "drop"]);
  });

  it("fails a delete in an onClick, and passes one in onConfirm", () => {
    const bare = `<button onClick={() => void run(() => deleteTier(id), "Gone.")} />`;
    expect(deleteCalls(bare, ["deleteTier"]).unconfirmed).toHaveLength(1);

    const asked = `<ConfirmDialog onCancel={() => setDeleting(null)} onConfirm={() => void run(() => deleteTier(id))} />`;
    expect(deleteCalls(asked, ["deleteTier"])).toEqual({ unconfirmed: [], delegated: [] });
  });

  it("follows a named function to where it is used", () => {
    const asked = `async function remove(tier) { await deleteTier(slug, tier.id); }
      <ConfirmDialog onConfirm={() => { if (target) void remove(target); }} />`;
    expect(deleteCalls(asked, ["deleteTier"]).unconfirmed).toEqual([]);

    const bare = `async function remove(tier) { await deleteTier(slug, tier.id); }
      <button onClick={() => void remove(tier)} />`;
    expect(deleteCalls(bare, ["deleteTier"]).unconfirmed).toHaveLength(1);

    const handler = `const remove = async (tier) => { await deleteTier(slug, tier.id); };
      <button onClick={remove} />`;
    expect(deleteCalls(handler, ["deleteTier"]).unconfirmed).toHaveLength(1);

    const unused = `export function Screen() { return <p onMouseEnter={x}>{deleteTier(1)}</p>; }`;
    expect(deleteCalls(unused, ["deleteTier"]).unconfirmed).toHaveLength(1);
  });

  it("records a delete handed down as an onDelete… prop", () => {
    const parent = `<Editor onDeleteImage={async (id) => { await run(() => deleteShowcaseImage(slug, id)); }} />`;
    expect(deleteCalls(parent, ["deleteShowcaseImage"])).toEqual({ unconfirmed: [], delegated: ["onDeleteImage"] });
  });

  it("ignores comments", () => {
    expect(deleteCalls("// deleteTier(1) went through on one tap\n", ["deleteTier"]).unconfirmed).toEqual([]);
  });
});

describe("every back-office delete asks first (BF-1)", () => {
  const sources = files(["app/admin", "../../packages/backoffice"]).map((path) => ({
    path: relative(ROOT, path),
    source: readFileSync(path, "utf8"),
  }));

  it("the API deletes are reached only through a confirm step", () => {
    const unconfirmed: string[] = [];
    for (const { path, source } of sources) {
      const names = apiDeletes(source);
      if (names.length === 0) continue;
      for (const line of deleteCalls(source, names).unconfirmed) unconfirmed.push(`${path}:${line}`);
    }
    expect(unconfirmed).toEqual([]);
  });

  it("a delete handed down as a prop is called only through a confirm step", () => {
    const delegated = new Set<string>();
    for (const { source } of sources) {
      const names = apiDeletes(source);
      if (names.length > 0) for (const name of deleteCalls(source, names).delegated) delegated.add(name);
    }
    expect(delegated.size).toBeGreaterThan(0);

    const unconfirmed: string[] = [];
    for (const name of delegated) {
      let calls = 0;
      for (const { path, source } of sources) {
        const verdict = deleteCalls(source, [name]);
        calls += Array.from(code(source).matchAll(new RegExp(`\\b${name}\\s*(?:\\?\\.)?\\(`, "g"))).length;
        for (const line of verdict.unconfirmed) unconfirmed.push(`${path}:${line}`);
      }
      // A prop nobody calls cannot be judged; one that is called must be.
      if (calls === 0) unconfirmed.push(`${name}: never called`);
    }
    expect(unconfirmed).toEqual([]);
  });

  it("finds the deletes it guards", () => {
    // If the API layer were renamed, the guard would pass on nothing.
    const guarded = sources.flatMap(({ source }) => apiDeletes(source));
    expect(guarded).toEqual(expect.arrayContaining(["deleteCategory", "deleteTier", "deleteShowcaseImage"]));
  });
});
