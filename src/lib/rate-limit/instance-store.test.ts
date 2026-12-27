import { describe, it } from "vitest";
import { createInstanceRateLimitStore } from "./instance-store";
import { RATE_LIMIT_STORE_CONTRACT_CASES } from "./testing/rate-limit-store-contract";

describe("the rate-limit store in one instance's memory", () => {
  it.each(RATE_LIMIT_STORE_CONTRACT_CASES)("$name", async ({ run }) => {
    let now = Date.UTC(2026, 11, 26);
    await run({
      store: createInstanceRateLimitStore(() => now),
      advance: async (ms) => {
        now += ms;
      },
    });
  });
});
