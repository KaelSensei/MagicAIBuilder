/**
 * Vitest for the mutation run (`stryker.config.mjs`): the suite's set-up, with
 * the modules' own unit tests only, not their components' (`.test.tsx`).
 *
 * Most of the app imports the domain, so its other tests reach it too, and
 * they cost more than they tell (runs 52175926335 and 52186609460, 2026-12-27):
 *
 * - with every test, the first run failed: one page test of the builder breaks
 *   under Stryker, and one failing test stops the run;
 * - with the tests of `src/lib` as well, `format-rules` was half done after 94
 *   minutes; with the modules' alone it ends in 33. On `rules-reference` those
 *   tests caught one mutant of 365 more.
 *
 * A mutant that only another test would notice, a component's included, is
 * therefore reported as a survivor.
 */
import { defineConfig } from "vitest/config";
import wholeSuite from "./vitest.config";

export default defineConfig({
  ...wholeSuite,
  test: { ...wholeSuite.test, include: ["src/modules/**/*.test.ts"] },
});
