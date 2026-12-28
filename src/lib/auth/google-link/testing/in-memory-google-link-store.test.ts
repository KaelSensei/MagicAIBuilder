/** Runs the contract of the Google link store against its fake. */
import { describe, it } from "vitest";
import { inMemorySecurityLog } from "@/lib/auth/security-log/testing/in-memory-security-log";
import { GOOGLE_LINK_STORE_CONTRACT_CASES } from "./google-link-store-contract";
import { inMemoryGoogleLinkStore } from "./in-memory-google-link-store";

describe("in-memory Google link store, contract", () => {
  it.each(GOOGLE_LINK_STORE_CONTRACT_CASES)("$name", async ({ run }) => {
    const { log } = inMemorySecurityLog();
    const links = inMemoryGoogleLinkStore(log);
    let accounts = 0;
    await run({
      links,
      log,
      seedAccount: async (googleId) => {
        accounts += 1;
        const userId = `user-${accounts}`;
        const address = `${userId}@example.com`;
        links.addAccount(userId, address, googleId);
        return { userId, address };
      },
      ownerOf: async (googleId) => links.owners().get(googleId) ?? null,
      verifiedAt: async (userId) => links.verifiedAt(userId),
    });
  });
});
