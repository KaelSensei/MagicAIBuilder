import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * What the chrome around the cards may wear (docs/design/design-system.md).
 *
 * - It has no hue: no violet, purple or indigo class. Colour comes from card
 *   art and from data, through the `--tone-*` tokens.
 * - No emoji and no sparkle stands for an icon.
 * - `--accent` is near-white in the dark theme, so a white label on it cannot
 *   be read. The label of an accent fill is `--on-accent`, which
 *   `contrast.test.ts` holds at 4.5:1 on the fill and on its hover.
 * - A `var()` whose token does not exist paints nothing, or the inherited
 *   colour, and neither TypeScript nor Tailwind says so.
 */
const SOURCE_ROOTS = ["src/components", "src/app", "src/modules"] as const;

/** Tokens a library sets on its own elements, not `globals.css`. */
const LIBRARY_TOKENS = ["--spacing", "--radix-"] as const;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return walk(full);
    return /\.tsx?$/.test(full) && !full.includes(".test.") ? [full] : [];
  });
}

/** A source without its block comments, which may name what the code must not. */
function codeOf(file: string): string {
  return readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
}

const SOURCES = SOURCE_ROOTS.flatMap(walk).map((file) => ({
  file,
  text: codeOf(file),
}));

/** The files whose code matches `pattern`. */
function filesMatching(pattern: RegExp): readonly string[] {
  return SOURCES.filter(({ text }) => pattern.test(text)).map(
    ({ file }) => file
  );
}

/** The string literals of a source, so each class list is read on its own. */
function literalsOf(text: string): readonly string[] {
  return text.match(/"[^"]*"|`[^`]*`/g) ?? [];
}

/** A full accent fill, hover included; `bg-[var(--accent)]/10` is a tint, not a fill. */
const ACCENT_FILL = /bg-\[var\(--accent\)\](?!\/)/;

function writesWhiteOnAccent(classList: string): boolean {
  return ACCENT_FILL.test(classList) && /text-white/.test(classList);
}

describe("the label of an accent fill", () => {
  it("is never white", () => {
    const offenders = SOURCES.filter(({ text }) =>
      literalsOf(text).some(writesWhiteOnAccent)
    ).map(({ file }) => file);

    expect(offenders).toEqual([]);
  });

  it.each([
    '"bg-[var(--accent)] text-white"',
    '"bg-[var(--accent)]/20 hover:bg-[var(--accent)] hover:text-white"',
  ])("recognises white on the accent in %s", (source) => {
    expect(literalsOf(source).some(writesWhiteOnAccent)).toBe(true);
  });

  it.each([
    '"bg-[var(--accent)] text-[var(--on-accent)]"',
    '"bg-[var(--accent)]/10 text-white"',
    '"bg-black/60 text-white"',
  ])("leaves %s alone", (source) => {
    expect(literalsOf(source).some(writesWhiteOnAccent)).toBe(false);
  });
});

describe("the chrome around the cards", () => {
  it("has no violet, purple or indigo of its own", () => {
    expect(filesMatching(/-(?:violet|purple|indigo)-\d{2,3}\b/)).toEqual([]);
  });

  it("uses no sparkle for what a model writes", () => {
    expect(filesMatching(/\bSparkles?\b/)).toEqual([]);
  });

  it("draws no emoji", () => {
    // U+FE0F asks for the emoji drawing of a character that also has a plain one.
    expect(filesMatching(/\p{Emoji_Presentation}|\uFE0F/u)).toEqual([]);
  });
});

describe("the tokens components read", () => {
  it("all exist in globals.css", () => {
    const stylesheet = readFileSync("src/styles/globals.css", "utf8");
    // A component may set its own variable in an inline style, such as the
    // builder's `"--search-w": "300px"` (I-117 requirement 3.1).
    const setInline = SOURCES.flatMap(({ text }) =>
      [...text.matchAll(/["'](--[a-z0-9-]+)["']\s*:/g)].map(([, token]) => token)
    );
    const defined = new Set([
      ...(stylesheet.match(/--[a-z0-9-]+(?=\s*:)/g) ?? []),
      ...setInline,
    ]);

    const unknown = SOURCES.flatMap(({ file, text }) =>
      // A name that ends in a dash is completed by a template, such as `--bracket-${level}`.
      [...text.matchAll(/var\((--[a-z0-9-]*[a-z0-9])(?![a-z0-9-]|\$)/g)]
        .map(([, token]) => token)
        .filter((token) => token !== undefined)
        .filter((token) => !defined.has(token))
        .filter((token) => !LIBRARY_TOKENS.some((own) => token.startsWith(own)))
        .map((token) => `${file}: ${token}`)
    );

    expect(unknown).toEqual([]);
  });
});
