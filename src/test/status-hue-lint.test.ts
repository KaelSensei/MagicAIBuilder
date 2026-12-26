// @vitest-environment node
/**
 * Pins the status hue ban of `eslint.config.mjs` (I-49 requirement 3.2) by linting small component
 * sources with the repository's own config: a status takes a `--tone-*` token, so a raw Tailwind
 * hue such as `text-red-400` fails `pnpm lint`, except in the files the config lists with a reason.
 */
import { ESLint } from "eslint";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

/** The repository root, two levels above this file (`src/test/`). */
const REPO_ROOT = join(__dirname, "..", "..");

/** A shipped component with no exception. */
const COMPONENT_FILE = "src/components/example/Example.tsx";

/** Loading the ESLint configuration can exceed a test's 5 s in a loaded full run (#1640). */
const CONFIG_LOAD_TIMEOUT_MS = 60_000;

let eslint: ESLint;

beforeAll(async () => {
  eslint = new ESLint({ cwd: REPO_ROOT });
  await eslint.lintText("", { filePath: join(REPO_ROOT, COMPONENT_FILE) });
}, CONFIG_LOAD_TIMEOUT_MS);

/** The rule ids ESLint reports for `source` linted as `file`, in order. */
async function rulesReportedFor(
  source: string,
  file = COMPONENT_FILE
): Promise<readonly string[]> {
  const [result] = await eslint.lintText(source, {
    filePath: join(REPO_ROOT, file),
  });
  return (result?.messages ?? []).map((message) => message.ruleId ?? "fatal");
}

describe("raw status hues", () => {
  it.each([
    "text-red-400",
    "px-2 hover:text-amber-400",
    "bg-green-500/10",
    "border-emerald-500",
    "ring-red-500/60",
    "text-sky-300",
    "bg-red-600/20",
    "text-red-600",
    "!text-red-400",
  ])("rejects the class %s", async (classes) => {
    expect(
      await rulesReportedFor(`export const LOOK = "${classes}";\n`)
    ).toEqual(["no-restricted-syntax"]);
  });

  it("rejects a hue inside a template", async () => {
    const source =
      "export const look = (size: string) => `${size} text-red-400`;\n";

    expect(await rulesReportedFor(source)).toEqual(["no-restricted-syntax"]);
  });

  it.each([
    "src/app/[locale]/example/page.tsx",
    "src/modules/example/ui/Example.tsx",
  ])("rejects a hue in %s", async (file) => {
    expect(
      await rulesReportedFor('export const LOOK = "text-red-400";\n', file)
    ).toEqual(["no-restricted-syntax"]);
  });

  it.each([
    "text-[var(--tone-danger)]",
    // The fill under white text, which docs/design/design-system.md documents.
    "bg-red-600 text-white hover:bg-red-700",
    "bg-red-600/80 hover:bg-red-600",
    "mono-red-2024",
  ])("accepts %s", async (classes) => {
    expect(
      await rulesReportedFor(`export const LOOK = "${classes}";\n`)
    ).toEqual([]);
  });
});

/**
 * The files `STATUS_HUE_EXCEPTIONS` lets through. One that has moved to the tokens must leave both
 * lists: the ban ends with none (I-49 requirement 3.2).
 */
const FILES_WITH_AN_EXCEPTION = [
  "src/components/community/RatingHistogramBars.tsx",
  "src/components/community/StarRating.tsx",
  "src/components/deck/BracketCountValue.tsx",
  "src/components/deck/DeckWizard.tsx",
  "src/components/deck/bracket-badge-styles.ts",
  "src/components/ui/Toast.tsx",
  "src/modules/meta-insights/ui/RecommendationProvenance.tsx",
] as const;

describe("the files with an exception", () => {
  it.each(FILES_WITH_AN_EXCEPTION)(
    "lets %s keep its raw hues, and it still has some",
    async (file) => {
      const source = readFileSync(join(REPO_ROOT, file), "utf8");

      expect(source).toMatch(/-(?:red|amber|green|emerald|sky|blue)-\d{3}/);
      expect(await rulesReportedFor(source, file)).not.toContain(
        "no-restricted-syntax"
      );
    }
  );
});
