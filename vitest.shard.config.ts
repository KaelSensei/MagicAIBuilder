/**
 * Vitest for one CI shard (`.github/workflows/ci.yml`, job `test`): the same
 * tests and the same coverage scope as `vitest.config.ts`, for a run given
 * `--shard=<index>/<count>`.
 *
 * It differs in two ways, both about reporting:
 *
 * - the results and the coverage go to `.vitest-reports/blob-<index>-<count>.json`,
 *   which `vitest run --coverage --merge-reports` reads in the job `coverage`;
 * - no coverage report is written and no floor is checked, because one shard
 *   sees only its share of the tests, and would fail floors the whole suite
 *   meets. The merge runs with `vitest.config.ts`, whose floors then apply to
 *   the merged coverage. Never merge with this file.
 */
import { defineConfig } from "vitest/config";
import wholeSuite from "./vitest.config";

export default defineConfig({
  ...wholeSuite,
  test: {
    ...wholeSuite.test,
    // Naming a reporter replaces Vitest's defaults, so the two that print a
    // failure in the job log and on the pull request are named as well.
    reporters: ["default", "github-actions", "blob"],
    coverage: {
      ...wholeSuite.test?.coverage,
      provider: "v8",
      enabled: true,
      reporter: [],
      thresholds: undefined,
    },
  },
});
