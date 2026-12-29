// @vitest-environment node
/**
 * Pins what makes the weekly mutation run (`.github/workflows/mutation.yml`)
 * worth reading. Its 43 scheduled runs from 2026-11-13 to 2026-12-27 all
 * stopped before a score, and GitHub showed every one of them green.
 *
 * The workflow's own scripts are run, not only read.
 */
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import strykerConfig from "../stryker.config.mjs";
import mutationConfig from "../vitest.mutation.config";
import wholeSuiteConfig from "../vitest.config";
import { workflowContent } from "./utils/workflow-files";

const ROOT = join(__dirname, "..");
const MODULES = join(ROOT, "src", "modules");

const stepsSchema = z.array(
  z.object({
    id: z.string().optional(),
    name: z.string().optional(),
    run: z.string().optional(),
    env: z.record(z.string(), z.unknown()).optional(),
    "continue-on-error": z.unknown().optional(),
    "timeout-minutes": z.number().optional(),
  })
);

const { jobs } = z
  .object({
    jobs: z.object({
      contexts: z.object({
        outputs: z.record(z.string(), z.string()),
        steps: stepsSchema,
      }),
      mutation: z.object({
        "continue-on-error": z.unknown(),
        "timeout-minutes": z.number(),
        strategy: z.object({
          "fail-fast": z.unknown(),
          matrix: z.record(z.string(), z.unknown()),
        }),
        steps: stepsSchema,
      }),
    }),
  })
  .parse(workflowContent("mutation.yml"));

const listStep = jobs.contexts.steps.find(({ id }) => id === "list");
const strykerStep = jobs.mutation.steps.find(
  ({ name }) => name === "Run Stryker"
);

let folder: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "mutation-run-"));
});

afterEach(() => {
  rmSync(folder, { recursive: true });
});

/** Runs a step's script as GitHub does, from the root of this checkout. */
function runScript(
  script: string | undefined,
  env: Readonly<Record<string, string>>
): number | null {
  if (script === undefined) throw new Error("the workflow has no such step");
  return spawnSync("bash", ["-e", "-c", script], {
    cwd: ROOT,
    env: { ...process.env, ...env },
  }).status;
}

/** Runs the Stryker step with a `pnpm` that notes its arguments and exits with `code`. */
function runStrykerStep(code: number) {
  const args = join(folder, "args");
  writeFileSync(
    join(folder, "pnpm"),
    `#!/bin/sh\nprintf '%s\\n' "$@" > "${args}"\nexit ${code}\n`,
    { mode: 0o755 }
  );
  const status = runScript(strykerStep?.run, {
    CONTEXT: "combos",
    PATH: `${folder}${delimiter}${process.env.PATH ?? ""}`,
  });
  return { status, args: readFileSync(args, "utf8").split("\n") };
}

describe("the mutation run", () => {
  it("is red on the weekly run when Stryker stops before a score, and advisory on a pull request", () => {
    expect(jobs.mutation["continue-on-error"]).toBe(
      "${{ github.event_name == 'pull_request' }}"
    );
    expect(strykerStep?.["continue-on-error"]).toBeUndefined();
    expect(runStrykerStep(1).status).toBe(1);
  });

  it("is red, not cancelled, when a context takes too long", () => {
    // GitHub fails a job whose step runs out of time, and cancels one that runs out itself.
    expect(strykerStep?.["timeout-minutes"]).toBeLessThan(
      jobs.mutation["timeout-minutes"]
    );
  });

  it("scores every context that has a domain folder", () => {
    const contexts = readdirSync(MODULES).filter((context) =>
      existsSync(join(MODULES, context, "domain"))
    );
    const output = join(folder, "output");

    runScript(listStep?.run, { GITHUB_OUTPUT: output });

    const listed = z
      .array(z.string())
      .parse(JSON.parse(readFileSync(output, "utf8").replace(/^list=/, "")));
    expect(listed.toSorted()).toEqual(contexts.toSorted());
    expect(jobs.contexts.outputs.list).toBe("${{ steps.list.outputs.list }}");
    expect(jobs.mutation.strategy.matrix.context).toBe(
      "${{ fromJSON(needs.contexts.outputs.list) }}"
    );
  });

  it("mutates in each job the domain of its own context", () => {
    expect(strykerStep?.env?.CONTEXT).toBe("${{ matrix.context }}");
    expect(runStrykerStep(0).args).toContain(
      "src/modules/combos/domain/**/*.ts,!**/*.test.ts"
    );
  });

  it("goes on with the other contexts when one fails", () => {
    expect(jobs.mutation.strategy["fail-fast"]).toBe(false);
  });

  it("runs the modules' own unit tests, with the suite's set-up", () => {
    expect(strykerConfig.vitest?.configFile).toBe("vitest.mutation.config.ts");
    expect(mutationConfig.test?.setupFiles).toEqual(
      wholeSuiteConfig.test?.setupFiles
    );
    expect(mutationConfig.test?.include).toEqual(["src/modules/**/*.test.ts"]);
  });
});
