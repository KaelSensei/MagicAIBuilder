// @vitest-environment node
/**
 * Pins the required check of `.github/workflows/ci.yml`. Branch protection on
 * `main` and the merge scripts wait for one check, "Lint, Typecheck, Test,
 * Build", while the work runs in parallel jobs. GitHub counts a skipped
 * required check as passing, so a wrong `needs` or `if` here would let a red
 * pull request merge without anyone seeing it.
 *
 * The verdict step's own script is run, not only read. js-yaml is resolved from
 * `@eslint/eslintrc`, which depends on it, rather than added to package.json,
 * as `src/test/lighthouse-budgets.test.ts` does for LHCI's modules.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import shardConfig from "../vitest.shard.config";
import wholeSuiteConfig from "../vitest.config";

/** The repository root, one level above this file. */
const REPO_ROOT = join(__dirname, "..");

/** The name that branch protection on `main` and the merge scripts wait for. */
const REQUIRED_CHECK = "Lint, Typecheck, Test, Build";

const stepSchema = z.object({
  name: z.string().optional(),
  run: z.string().optional(),
  if: z.unknown().optional(),
  "continue-on-error": z.unknown().optional(),
});

const jobSchema = z.object({
  name: z.string(),
  needs: z.array(z.string()).default([]),
  if: z.unknown().optional(),
  "continue-on-error": z.unknown().optional(),
  steps: z.array(stepSchema),
});

const workflowSchema = z.object({ jobs: z.record(z.string(), jobSchema) });

type Job = z.infer<typeof jobSchema>;
type Step = z.infer<typeof stepSchema>;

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

const { jobs } = workflowSchema.parse(
  load(readFileSync(join(REPO_ROOT, ".github", "workflows", "ci.yml"), "utf8"))
);

/** The one job that carries the required name, with its id. */
function requiredJob(): readonly [string, Job] {
  const [found, ...others] = Object.entries(jobs).filter(
    ([, job]) => job.name === REQUIRED_CHECK
  );
  if (!found || others.length > 0)
    throw new Error(`ci.yml must have exactly one job "${REQUIRED_CHECK}"`);
  return found;
}

/** Every job but the required one: the jobs that do the work. */
function workJobs(): readonly (readonly [string, Job])[] {
  const [requiredId] = requiredJob();
  return Object.entries(jobs).filter(([id]) => id !== requiredId);
}

/** Every step of the jobs that do the work. */
function workSteps(): readonly Step[] {
  return workJobs().flatMap(([, job]) => job.steps);
}

/** The exit code of the verdict step's script, given the needed jobs' results. */
function verdict(results: string): number | null {
  const [, job] = requiredJob();
  const script = job.steps.find((step) => step.run !== undefined)?.run;
  if (script === undefined) throw new Error("the required job runs no script");
  // `bash -e` is how GitHub runs a `run:` step on Linux.
  return spawnSync("bash", ["-e", "-c", script], {
    env: { ...process.env, NEEDS: "{}", RESULTS: results },
  }).status;
}

describe("the required check of ci.yml", () => {
  it("needs every other job, so that none can fail unseen", () => {
    const [, job] = requiredJob();

    expect(job.needs.toSorted()).toEqual(
      workJobs()
        .map(([id]) => id)
        .toSorted()
    );
  });

  it("runs even when a job it needs failed, since a skipped check passes", () => {
    const [, job] = requiredJob();

    expect(job.if).toBe("always()");
  });

  it("passes when every job succeeded", () => {
    expect(verdict("success success success success")).toBe(0);
  });

  it.each(["failure", "cancelled", "skipped"])(
    "fails when one job ended as %s, wherever it stands",
    (result) => {
      expect(verdict(`${result} success success`)).toBe(1);
      expect(verdict(`success success ${result}`)).toBe(1);
    }
  );

  it("fails when it is given no result at all", () => {
    expect(verdict("")).toBe(1);
  });
});

describe("the jobs that the required check needs", () => {
  it("never report a failure as a success", () => {
    const forgiving = workJobs().filter(
      ([, job]) => job["continue-on-error"] !== undefined
    );

    expect(forgiving).toEqual([]);
  });

  it.each([
    "pnpm audit --prod --audit-level=high",
    "pnpm lint",
    "pnpm arch",
    "npx tsc --noEmit",
    "npx vitest run --config vitest.shard.config.ts --shard=${{ matrix.shard }}/${{ strategy.job-total }}",
    "pnpm test:coverage --merge-reports",
    "pnpm build",
    "node scripts/check-bundle-budget.mjs",
  ])("run `%s` as a blocking step", (command) => {
    const step = workSteps().find(({ run }) => run === command);

    expect(step).toBeDefined();
    expect(step?.if).toBeUndefined();
    expect(step?.["continue-on-error"]).toBeUndefined();
  });
});

describe("vitest.shard.config.ts", () => {
  it("measures the same tests and files as the whole suite, and leaves the floors to the merge", () => {
    const { coverage: shardCoverage, ...shardTest } = shardConfig.test ?? {};
    const { coverage: suiteCoverage, ...suiteTest } =
      wholeSuiteConfig.test ?? {};

    expect(shardTest).toEqual({
      ...suiteTest,
      reporters: ["default", "github-actions", "blob"],
    });
    expect(shardCoverage).toEqual({
      ...suiteCoverage,
      enabled: true,
      reporter: [],
      thresholds: undefined,
    });
    expect(suiteCoverage).toHaveProperty("thresholds");
  });
});
