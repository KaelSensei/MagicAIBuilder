// @vitest-environment node
/**
 * Pins what makes the weekly mutation run (`.github/workflows/mutation.yml`)
 * worth reading. From 2026-12-14 to 2026-12-25 it gave no score twelve times in
 * a row, and GitHub showed every one of those runs green.
 *
 * The step that lists the contexts is run, not only read.
 */
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import mutationConfig from "../vitest.mutation.config";
import wholeSuiteConfig from "../vitest.config";
import { workflowContent } from "./utils/workflow-files";

const ROOT = join(__dirname, "..");
const MODULES = join(ROOT, "src", "modules");

const { jobs } = z
  .object({
    jobs: z.object({
      contexts: z
        .object({
          steps: z.array(
            z.object({ id: z.string().optional(), run: z.string().optional() })
          ),
        })
        .default({ steps: [] }),
      mutation: z.object({
        "continue-on-error": z.unknown(),
        strategy: z.object({ "fail-fast": z.unknown() }).optional(),
      }),
    }),
  })
  .parse(workflowContent("mutation.yml"));

/** What the workflow's own script answers for this checkout. */
function listedContexts(): unknown {
  const script = jobs.contexts.steps.find(({ id }) => id === "list")?.run;
  if (script === undefined) throw new Error("no step lists the contexts");
  const folder = mkdtempSync(join(tmpdir(), "mutation-run-"));
  try {
    const output = join(folder, "output");
    spawnSync("bash", ["-e", "-c", script], {
      cwd: ROOT,
      env: { ...process.env, GITHUB_OUTPUT: output },
    });
    return JSON.parse(readFileSync(output, "utf8").replace(/^list=/, ""));
  } finally {
    rmSync(folder, { recursive: true });
  }
}

describe("the mutation run", () => {
  it("is red on the weekly run when Stryker stops before a score, and advisory on a pull request", () => {
    expect(jobs.mutation["continue-on-error"]).toBe(
      "${{ github.event_name == 'pull_request' }}"
    );
  });

  it("scores every context that has a domain folder", () => {
    const contexts = readdirSync(MODULES).filter((context) =>
      existsSync(join(MODULES, context, "domain"))
    );

    expect(listedContexts()).toEqual(contexts.toSorted());
  });

  it("goes on with the other contexts when one fails", () => {
    expect(jobs.mutation.strategy?.["fail-fast"]).toBe(false);
  });

  it("runs the modules' own tests, with the suite's set-up", () => {
    expect(mutationConfig.test?.setupFiles).toEqual(
      wholeSuiteConfig.test?.setupFiles
    );
    expect(mutationConfig.test?.include).toEqual(["src/modules/**/*.test.ts"]);
  });
});
