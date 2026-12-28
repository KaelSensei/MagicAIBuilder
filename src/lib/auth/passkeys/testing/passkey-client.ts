/**
 * The members of the Prisma client that signing in with a passkey uses,
 * answered by the in-memory stores, for tests that run the real Auth.js route
 * over `stubPrisma`.
 *
 * @module auth/passkeys/testing/passkey-client
 */
import type { StoredChallenge } from "@/lib/auth/passkeys/challenge";
import type { PrismaStubMembers } from "@/test/prisma-stub";
import type { InMemoryChallengeStore } from "./in-memory-challenge-store";
import type { InMemoryPasskeyStore } from "./in-memory-passkey-store";

/** What `noteUse` sends. */
interface UseUpdate {
  readonly where: { readonly id: string };
  readonly data: {
    readonly counter: number;
    readonly backedUp: boolean;
    readonly lastUsedAt: Date;
  };
}

/** @returns the stub's members, and the answer to the statement that takes a challenge */
export function passkeyClient(
  passkeys: InMemoryPasskeyStore,
  challenges: InMemoryChallengeStore
) {
  return {
    takeChallenge: async (challenge: string) => {
      const taken = await challenges.consume(challenge);
      return taken ? [taken] : [];
    },
    members: {
      authChallenge: {
        create: ({ data }: { readonly data: StoredChallenge }) =>
          challenges.issue(data, new Date()),
        deleteMany: async () => ({ count: 0 }),
      },
      passkey: {
        findUnique: async ({
          where,
        }: {
          readonly where: { readonly credentialId: string };
        }) => {
          const found = await passkeys.find(where.credentialId);
          return found && { ...found, user: found.owner };
        },
        updateMany: async ({ where, data }: UseUpdate) => {
          const { counter, backedUp, lastUsedAt: at } = data;
          const use = { id: where.id, counter, backedUp, at };
          return { count: (await passkeys.noteUse(use)) === "noted" ? 1 : 0 };
        },
        count: async ({ where }: Pick<UseUpdate, "where">) =>
          passkeys.rows().filter(({ id }) => id === where.id).length,
      },
    } satisfies PrismaStubMembers,
  };
}
