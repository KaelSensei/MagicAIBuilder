/**
 * Reads the text of every code file under `src/` that ships, for guard tests
 * that forbid a call or a name anywhere in the app.
 *
 * Why: some promises hold only if no file at all breaks them, such as "no
 * code registers the offline worker" (I-19) or "no code listens for the
 * browser's install prompt" (I-40). A guard reads the raw text, so a comment
 * or a string that names the forbidden thing also fails it, the safe
 * direction. Test files run in Vitest only, so they may name it as a sample.
 *
 * @module test/shipped-sources
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

/** Code files that ship. */
const SHIPPED_CODE = /\.(?:[cm]?js|jsx|tsx?)$/;

/** Test files, which run in Vitest only and never ship. */
const TEST_CODE = /\.test\.tsx?$/;

/** A code file of the app. `path` is relative to the repository root. */
export interface ShippedSource {
  readonly path: string;
  readonly source: string;
}

/**
 * Reads every code file under `src/` but the test files. Fixtures and test
 * support are read too: a guard that must leave one out names its path.
 *
 * @returns the files, sorted by path
 */
export function readShippedSources(): readonly ShippedSource[] {
  return readdirSync(join(process.cwd(), "src"), {
    recursive: true,
    withFileTypes: true,
  })
    .filter((entry) => entry.isFile() && SHIPPED_CODE.test(entry.name))
    .filter((entry) => !TEST_CODE.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
    .map((path) => ({
      path: relative(process.cwd(), path),
      source: readFileSync(path, "utf8"),
    }))
    .sort((a, b) => a.path.localeCompare(b.path));
}

/**
 * The shipped code files under `src/` whose text matches `pattern`.
 *
 * @param pattern - what the guard forbids; tested against each whole file
 * @returns repository paths, sorted
 */
export function shippedSourcesMatching(pattern: RegExp): readonly string[] {
  return readShippedSources()
    .filter(({ source }) => pattern.test(source))
    .map(({ path }) => path);
}
