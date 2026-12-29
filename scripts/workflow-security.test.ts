// @vitest-environment node
/**
 * Pins what keeps the GitHub workflows safe, and OpenSSF Scorecard's badge
 * alive: what a workflow runs, and what its token may do
 * (docs/engineering/dx-ci-overview.md, "Workflow security").
 */
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  workflowContent,
  workflowFiles,
  workflowText,
} from "./utils/workflow-files";

/** What a token may do: one level for everything, or one per scope. */
const permissionsSchema = z.union([
  z.string(),
  z.record(z.string(), z.string()),
]);

const workflowSchema = z.object({ permissions: permissionsSchema });

describe.each(workflowFiles())("the workflow %s", (file) => {
  it("runs each action at a commit nobody can move, and names its version", () => {
    const actions = workflowText(file).match(/(?<=uses: ).+/g) ?? [];

    // Dependabot reads the comment, and updates it with the commit.
    const movable = actions.filter(
      (action) => !/^[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/.test(action)
    );

    expect(actions).not.toEqual([]);
    expect(movable).toEqual([]);
  });

  it("gives its jobs a token that only reads, unless a job asks for more", () => {
    // Without the key, GitHub gives the repository's default, a setting that
    // no pull request shows.
    const { permissions } = workflowSchema.parse(workflowContent(file));

    expect(JSON.stringify(permissions)).not.toContain("write");
  });
});

/**
 * The rules a workflow must keep for Scorecard to accept its results
 * (https://github.com/ossf/scorecard-action#workflow-restrictions, read
 * 2026-12-27). Scorecard only runs on `main`, so a broken rule would show after
 * a release, as a badge that no longer moves.
 */
describe("the workflow that publishes the Scorecard badge", () => {
  const job = z
    .strictObject({
      name: z.string(),
      "runs-on": z.literal("ubuntu-latest"),
      "timeout-minutes": z.number(),
      if: z.string(),
      permissions: permissionsSchema,
      steps: z.array(
        z.strictObject({
          name: z.string(),
          uses: z.string(),
          with: z.record(z.string(), z.unknown()),
        })
      ),
    })
    .readonly();
  const scorecardSchema = z.object({
    on: z.record(z.string(), z.unknown()),
    env: z.undefined().optional(),
    defaults: z.undefined().optional(),
    jobs: z.strictObject({ scorecard: job }),
  });

  it("holds nothing Scorecard refuses: no script, variable, container or other action", () => {
    const { jobs } = scorecardSchema.parse(workflowContent("scorecard.yml"));

    expect(jobs.scorecard.steps.map(({ uses }) => uses.split("@")[0])).toEqual([
      "actions/checkout",
      "ossf/scorecard-action",
    ]);
  });

  it("publishes the score of `main`, and turns red when Scorecard refuses it", () => {
    const { on, jobs } = scorecardSchema.parse(
      workflowContent("scorecard.yml")
    );
    const { permissions, steps } = jobs.scorecard;

    expect(on.push).toEqual({ branches: ["main"] });
    expect(permissions).toEqual({ "id-token": "write" });
    expect(steps.at(-1)?.with).toMatchObject({
      publish_results: true,
      fail_on_publish_error: true,
    });
  });
});
