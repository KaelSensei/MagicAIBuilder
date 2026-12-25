// @vitest-environment node
/**
 * Pins the framer-motion ban of `eslint.config.mjs` (I-71 slice 7). One
 * `import { motion } from "framer-motion"` in a shipped module puts every
 * feature of the library, about 30 kB, back in the first load of every route
 * that reaches it, and fails no other unit test. Its `m` elements are light but
 * keep their content hidden until the features arrive. Shipped code animates
 * `motion` from `@/components/ui/motion`, which does neither.
 *
 * The sources are linted with the repository's own config. The Node API ignores
 * `eslint-suppressions.json`, so the baseline hides nothing here.
 */
import { ESLint } from "eslint";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

/** The repository root, two levels above this file (`src/test/`). */
const REPO_ROOT = join(__dirname, "..", "..");

/** How long loading the repository's ESLint configuration may take on a loaded machine (#1640). */
const CONFIG_LOAD_TIMEOUT_MS = 60_000;

/** One file per config block that sets `no-restricted-imports`: each repeats the ban. */
const SHIPPED_FILES = [
  "src/app/[locale]/example/page.tsx",
  "src/components/example/Panel.tsx",
  "src/lib/example/panel.ts",
  "src/modules/example/ui/Panel.tsx",
] as const;

let eslint: ESLint;

beforeAll(async () => {
  eslint = new ESLint({ cwd: REPO_ROOT });
  await eslint.lintText("", { filePath: join(REPO_ROOT, SHIPPED_FILES[0]) });
}, CONFIG_LOAD_TIMEOUT_MS);

/** The rule ids ESLint reports for a module at `file` that imports `name` from `specifier`. */
async function rulesReportedFor(
  file: string,
  name: string,
  specifier: string
): Promise<readonly string[]> {
  const [result] = await eslint.lintText(
    `import ${name} from "${specifier}";\nexport const used = ${name.replace(/[{}]|\* as/g, "").trim()};\n`,
    { filePath: join(REPO_ROOT, file) }
  );
  return (result?.messages ?? []).map((message) => message.ruleId ?? "fatal");
}

describe("animating with framer-motion's own elements", () => {
  it.each(SHIPPED_FILES)("is rejected in %s", async (file) => {
    expect(await rulesReportedFor(file, "{ motion }", "framer-motion")).toEqual(
      ["no-restricted-imports"]
    );
  });

  it.each([
    ["the light elements", "{ m }", "framer-motion"],
    ["a component built on the full ones", "{ Reorder }", "framer-motion"],
    ["the features", "{ domMax }", "framer-motion"],
    ["the whole namespace", "* as library", "framer-motion"],
    ["the elements of a subpath", "{ div }", "framer-motion/client"],
  ])("is rejected through %s", async (_kind, name, specifier) => {
    expect(await rulesReportedFor(SHIPPED_FILES[1], name, specifier)).toEqual([
      "no-restricted-imports",
    ]);
  });

  it.each([
    ["the app's elements", "{ motion }", "@/components/ui/motion"],
    ["the exits of a list", "{ AnimatePresence }", "framer-motion"],
    ["the device's setting", "{ useReducedMotion }", "framer-motion"],
  ])("leaves %s allowed", async (_kind, name, specifier) => {
    expect(await rulesReportedFor(SHIPPED_FILES[1], name, specifier)).toEqual(
      []
    );
  });
});
