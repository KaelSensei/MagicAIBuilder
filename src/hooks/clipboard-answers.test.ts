/**
 * A Copy button always answers: when the browser refuses the clipboard, the
 * player reads that nothing was copied. This guard reads the shipped source and
 * holds three rules:
 *
 * 1. Only the files of {@link CLIPBOARD_WRITERS} write to the clipboard, each
 *    for its reason. A new Copy button calls `useCopyToClipboard`.
 * 2. Every caller of `useCopyToClipboard` takes its `refused` answer. ESLint
 *    then reports the name when the component shows nothing for it.
 * 3. Every caller of `shareOrCopy` and `shareLinkOrCopy`, which throw on a
 *    refusal, catches it.
 *
 * It reads the source, so it cannot tell what a component says of the refusal:
 * the component's own test does.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** The files that write to the clipboard, and who tells the player of a refusal. */
const CLIPBOARD_WRITERS: Readonly<Record<string, string>> = {
  "src/components/playtest/ActionLogHeader.tsx":
    "shows its own alert, which points to the log's text file",
  "src/hooks/useCopyToClipboard.ts": "answers `refused` to its caller (rule 2)",
  "src/lib/share-or-copy.ts": "throws to its caller (rule 3)",
};

/** A write through the async clipboard API, or through the command it replaced. */
const CLIPBOARD_WRITE = /\bclipboard\s*\??\.\s*write|execCommand\(\s*["']copy/;

const HOOK_CALL = /=\s*useCopyToClipboard\(\)/g;
/** The hook's three answers, the last one taken under its own name. */
const HOOK_CALL_WITH_REFUSED =
  /const \[\s*\w*,\s*\w+,\s*refused,?\s*\]\s*=\s*useCopyToClipboard\(\)/g;

const THROWING_COPY = /\bawait share(?:Link)?OrCopy\(/g;
/** A throwing copy awaited first inside its own `try`. */
const CAUGHT_COPY =
  /\btry \{\s*(?:const \w+ = |return )?await share(?:Link)?OrCopy\(/g;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) return walk(full);
    return /\.tsx?$/.test(full) && !full.includes(".test.") ? [full] : [];
  });
}

const SHIPPED = walk("src").map((path) => ({
  path,
  source: readFileSync(path, "utf8"),
}));

/** How many times `pattern` occurs in `source`. */
function count(source: string, pattern: RegExp): number {
  return source.match(pattern)?.length ?? 0;
}

describe("a copy the browser refuses", () => {
  it("is written by the files that answer for it, and no other", () => {
    const writers = SHIPPED.filter(({ source }) =>
      CLIPBOARD_WRITE.test(source)
    ).map(({ path }) => path);

    expect(writers.toSorted((a, b) => a.localeCompare(b))).toEqual(
      Object.keys(CLIPBOARD_WRITERS)
    );
  });

  it("reaches every component that copies through the hook", () => {
    const silent = SHIPPED.filter(
      ({ source }) =>
        count(source, HOOK_CALL) !== count(source, HOOK_CALL_WITH_REFUSED)
    ).map(({ path }) => path);

    expect(silent).toEqual([]);
  });

  it("is caught by every component that shares or copies", () => {
    const uncaught = SHIPPED.filter(
      ({ source }) =>
        count(source, THROWING_COPY) !== count(source, CAUGHT_COPY)
    ).map(({ path }) => path);

    expect(uncaught).toEqual([]);
  });

  it.each([
    "await navigator.clipboard.writeText(text)",
    "navigator.clipboard?.writeText(text)",
    "navigator.clipboard.write([item])",
    'document.execCommand("copy")',
  ])("reads %s as a write", (line) => {
    expect(line).toMatch(CLIPBOARD_WRITE);
  });

  it("leaves a paste alone", () => {
    expect("event.clipboardData.getData()").not.toMatch(CLIPBOARD_WRITE);
  });
});
