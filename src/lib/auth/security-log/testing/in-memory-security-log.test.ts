/** Runs the security log contract against the in-memory fake. */
import { describe, it } from "vitest";
import { inMemorySecurityLog } from "./in-memory-security-log";
import { SECURITY_LOG_CONTRACT_CASES } from "./security-log-contract";

describe("in-memory security log, contract", () => {
  it.each(SECURITY_LOG_CONTRACT_CASES)("$name", async ({ run }) => {
    const { log, deleteAccount } = inMemorySecurityLog();
    let accounts = 0;
    await run({
      log,
      seedAccount: async () => {
        accounts += 1;
        return `user-${accounts}`;
      },
      deleteAccount: async (userId) => deleteAccount(userId),
    });
  });
});
