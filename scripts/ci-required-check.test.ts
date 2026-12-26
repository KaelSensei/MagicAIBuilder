// @vitest-environment node
/**
 * Pins the checks that merges wait for: the required check of
 * `.github/workflows/ci.yml` and the browser suite's of `e2e.yml`. Branch protection on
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
  env: z.record(z.string(), z.unknown()).optional(),
  if: z.unknown().optional(),
  uses: z.string().optional(),
  with: z.record(z.string(), z.unknown()).optional(),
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

/** A workflow and the one job of it that gives the verdict. */
interface Gate {
  readonly file: string;
  readonly check: string;
  /** Ids of the jobs that report without blocking, and that the verdict leaves out. */
  readonly advisory: readonly string[];
}

const CI: Gate = {
  file: "ci.yml",
  check: REQUIRED_CHECK,
  advisory: ["sonar"],
};
/** The check `promote.sh land` waits for on a promotion, beside the required one. */
const E2E: Gate = {
  file: "e2e.yml",
  check: "Playwright in Docker",
  advisory: [],
};

function jobsOf({ file }: Gate): Readonly<Record<string, Job>> {
  const path = join(REPO_ROOT, ".github", "workflows", file);
  return workflowSchema.parse(load(readFileSync(path, "utf8"))).jobs;
}

/** The one job that carries the check's name, with its id. */
function verdictJob(gate: Gate): readonly [string, Job] {
  const [found, ...others] = Object.entries(jobsOf(gate)).filter(
    ([, job]) => job.name === gate.check
  );
  if (!found || others.length > 0)
    throw new Error(`${gate.file} must have exactly one job "${gate.check}"`);
  return found;
}

/**
 * Every job the verdict must need: all but the verdict itself and the jobs the
 * gate declares advisory, which no merge waits for.
 */
function workJobs(gate: Gate): readonly (readonly [string, Job])[] {
  const [verdictId] = verdictJob(gate);
  return Object.entries(jobsOf(gate)).filter(
    ([id]) => id !== verdictId && !gate.advisory.includes(id)
  );
}

/** The job of `ci.yml` with this id. */
function ciJob(id: string): Job {
  const job = jobsOf(CI)[id];
  if (!job) throw new Error(`ci.yml has no job "${id}"`);
  return job;
}

/** Every step of the jobs that do the work. */
function workSteps(gate: Gate): readonly Step[] {
  return workJobs(gate).flatMap(([, job]) => job.steps);
}

/** The exit code of the verdict step's script, given the needed jobs' results. */
function verdict(gate: Gate, results: string): number | null {
  const [, job] = verdictJob(gate);
  const script = job.steps.find((step) => step.run !== undefined)?.run;
  if (script === undefined) throw new Error("the verdict job runs no script");
  // `bash -e` is how GitHub runs a `run:` step on Linux.
  return spawnSync("bash", ["-e", "-c", script], {
    env: { ...process.env, NEEDS: "{}", RESULTS: results },
  }).status;
}

describe.each([CI, E2E])("the check $check of $file", (gate) => {
  it("needs every other job, so that none can fail unseen", () => {
    const [, job] = verdictJob(gate);

    expect(job.needs.toSorted()).toEqual(
      workJobs(gate)
        .map(([id]) => id)
        .toSorted()
    );
  });

  it("runs even when a job it needs failed, since a skipped check passes", () => {
    const [, job] = verdictJob(gate);

    expect(job.if).toBe("always()");
  });

  it("passes when every job succeeded", () => {
    expect(verdict(gate, "success success success success")).toBe(0);
  });

  it.each(["failure", "cancelled", "skipped"])(
    "fails when one job ended as %s, wherever it stands",
    (result) => {
      expect(verdict(gate, `${result} success success`)).toBe(1);
      expect(verdict(gate, `success success ${result}`)).toBe(1);
    }
  );

  it("fails when it is given no result at all", () => {
    expect(verdict(gate, "")).toBe(1);
  });
});

describe("the jobs that the checks need", () => {
  it.each([CI, E2E])(
    "never report a failure as a success, in $file",
    (gate) => {
      const forgiving = workJobs(gate).filter(
        ([, job]) => job["continue-on-error"] !== undefined
      );

      expect(forgiving).toEqual([]);
    }
  );

  it("run every shard of the browser suite", () => {
    const run = workSteps(E2E).find(({ env }) => env?.PLAYWRIGHT_SPEC);

    expect(run?.env?.PLAYWRIGHT_SPEC).toBe(
      "${{ inputs.spec }} --shard=${{ matrix.shard }}/${{ strategy.job-total }}"
    );
    expect(run?.if).toBeUndefined();
    expect(run?.["continue-on-error"]).toBeUndefined();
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
    const step = workSteps(CI).find(({ run }) => run === command);

    expect(step).toBeDefined();
    expect(step?.if).toBeUndefined();
    expect(step?.["continue-on-error"]).toBeUndefined();
  });
});

describe("the advisory SonarCloud job", () => {
  it("never turns the run red, whatever SonarCloud answers", () => {
    expect(ciJob("sonar")["continue-on-error"]).toBe(true);
  });

  it("reads the merged coverage instead of running the suite again", () => {
    const sonar = ciJob("sonar");
    const upload = ciJob("coverage").steps.find(({ uses }) =>
      uses?.startsWith("actions/upload-artifact")
    );
    const download = sonar.steps.find(({ uses }) =>
      uses?.startsWith("actions/download-artifact")
    );

    expect(sonar.needs).toEqual(["coverage"]);
    expect(upload?.with).toMatchObject({
      path: "coverage/lcov.info",
      "if-no-files-found": "error",
    });
    // sonar-project.properties reads coverage/lcov.info.
    expect(download?.with).toEqual({
      name: upload?.with?.name,
      path: "coverage",
    });
    expect(sonar.steps.flatMap(({ run }) => run ?? []).join("\n")).not.toMatch(
      /vitest|pnpm test/
    );
  });

  it("fails when the token is missing, rather than skip the scan unseen", () => {
    const guard = ciJob("sonar").steps.find(
      ({ name }) => name === "Require SONAR_TOKEN"
    );
    const exitCode = (token: string) =>
      spawnSync("bash", ["-e", "-c", guard?.run ?? "true"], {
        env: { ...process.env, SONAR_TOKEN: token },
      }).status;

    expect(exitCode("")).toBe(1);
    expect(exitCode("a-token")).toBe(0);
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
