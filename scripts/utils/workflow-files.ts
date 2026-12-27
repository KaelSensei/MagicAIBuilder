/**
 * The GitHub workflows of this repository, read for the tests that pin them.
 *
 * js-yaml is resolved from `@eslint/eslintrc`, which depends on it, rather than
 * added to package.json, as `src/test/lighthouse-budgets.test.ts` does for
 * LHCI's modules.
 */
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { z } from "zod";

const WORKFLOWS_DIR = join(__dirname, "..", "..", ".github", "workflows");

const requireHere = createRequire(import.meta.url);
const requireFromEslintrc = createRequire(
  requireHere.resolve("@eslint/eslintrc")
);
const { load } = z
  .object({
    load: z.custom<(text: string) => unknown>(
      (value) => typeof value === "function"
    ),
  })
  .parse(requireFromEslintrc("js-yaml"));

/** The file name of every workflow, such as `ci.yml`. */
export function workflowFiles(): readonly string[] {
  return readdirSync(WORKFLOWS_DIR).filter((file) => /\.ya?ml$/.test(file));
}

/** A workflow's text, comments included. Throws when the file does not exist. */
export function workflowText(file: string): string {
  return readFileSync(join(WORKFLOWS_DIR, file), "utf8");
}

/**
 * A workflow's content as js-yaml reads it, for the caller to parse with its
 * own schema. Throws when the file does not exist or is not valid YAML.
 */
export function workflowContent(file: string): unknown {
  return load(workflowText(file));
}
