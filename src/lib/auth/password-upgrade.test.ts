/**
 * What a sign-in does to the account's stored hash, with the port's fakes.
 */
import { beforeEach, describe, expect, it } from "vitest";
import {
  upgradePasswordHash,
  type PasswordUpgradePorts,
} from "./password-upgrade";
import {
  fakePasswordHasher,
  outdatedFakeHash,
} from "./testing/fake-password-hasher";
import { inMemoryPasswordHashStore } from "./testing/in-memory-password-hash-store";

const PASSWORD = "old pass";

let accounts: ReturnType<typeof inMemoryPasswordHashStore>;
let failures: unknown[];
let ports: PasswordUpgradePorts;

beforeEach(() => {
  accounts = inMemoryPasswordHashStore();
  failures = [];
  ports = {
    hasher: fakePasswordHasher(),
    store: accounts.store,
    onFailure: (error) => failures.push(error),
  };
});

describe("the upgrade of a password hash", () => {
  it("replaces an outdated hash with a new one of the same password", async () => {
    const storedHash = outdatedFakeHash(PASSWORD);
    const userId = await accounts.seedAccount(storedHash);

    await upgradePasswordHash(ports, {
      userId,
      password: PASSWORD,
      storedHash,
    });

    expect(await accounts.hashOf(userId)).toBe(`current:1:${PASSWORD}`);
  });

  it("keeps a hash that is up to date", async () => {
    const storedHash = await ports.hasher.hash(PASSWORD);
    const userId = await accounts.seedAccount(storedHash);

    await upgradePasswordHash(ports, {
      userId,
      password: PASSWORD,
      storedHash,
    });

    expect(await accounts.hashOf(userId)).toBe(storedHash);
  });

  it("keeps the password that was changed while the new hash was made", async () => {
    const storedHash = outdatedFakeHash(PASSWORD);
    const userId = await accounts.seedAccount("current:9:another password");

    await upgradePasswordHash(ports, {
      userId,
      password: PASSWORD,
      storedHash,
    });

    expect(await accounts.hashOf(userId)).toBe("current:9:another password");
    expect(failures).toEqual([]);
  });

  it.each<{ broken: string; change: Partial<PasswordUpgradePorts> }>([
    {
      broken: "store",
      change: {
        store: { replaceHash: () => Promise.reject(new Error("down")) },
      },
    },
    {
      broken: "hasher",
      change: {
        hasher: {
          shouldReplace: () => true,
          hash: () => Promise.reject(new Error("down")),
        },
      },
    },
  ])(
    "reports a failure of the $broken instead of throwing",
    async ({ change }) => {
      const storedHash = outdatedFakeHash(PASSWORD);
      const userId = await accounts.seedAccount(storedHash);

      await upgradePasswordHash(
        { ...ports, ...change },
        { userId, password: PASSWORD, storedHash }
      );

      expect(failures).toEqual([new Error("down")]);
      expect(await accounts.hashOf(userId)).toBe(storedHash);
    }
  );
});
