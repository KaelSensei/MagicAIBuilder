/** Runs the plan reader contract against the in-memory fake. */
import { describe, it } from "vitest";
import { inMemoryPlanReader } from "./in-memory-plan-reader";
import { PLAN_READER_CASES } from "./plan-reader-contract";

describe("in-memory plan reader, contract", () => {
  it.each(PLAN_READER_CASES)("$name", ({ run }) => run(inMemoryPlanReader()));
});
