/**
 * Runs the commitment row contract against the in-memory fake, so the tests
 * that use the fake can trust it to answer like PostgreSQL.
 */
import { describe, expect, it } from "vitest";

import { COMMITMENT_ROWS_CONTRACT_CASES } from "./commitment-rows-contract";
import { inMemoryCommitmentRows } from "./in-memory-commitment-rows";

describe("in-memory commitment rows", () => {
  describe("CommitmentRowRepository contract", () => {
    for (const contractCase of COMMITMENT_ROWS_CONTRACT_CASES) {
      it(contractCase.name, async () => {
        await expect(
          contractCase.run(inMemoryCommitmentRows())
        ).resolves.toBeUndefined();
      });
    }
  });
});
