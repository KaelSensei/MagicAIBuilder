/**
 * The members of the Prisma client that the session registry and `requireAuth`
 * use, answered by the in-memory session store, for tests that run the real
 * Auth.js callbacks and the real routes over `stubPrisma`.
 *
 * @module auth/session-registry/testing/session-registry-client
 */
import type { PrismaStubMembers } from "@/test/prisma-stub";
import type {
  NewSession,
  RevocationReason,
  SessionKey,
} from "@/lib/auth/session-registry/session-store";
import type { InMemorySessionStore } from "./in-memory-session-store";

/** Switches the database off, as an outage does. */
export interface Outage {
  isDown: boolean;
}

/** @returns the stub's members; each rejects while `outage` is on */
export function sessionRegistryClient(
  { store }: InMemorySessionStore,
  outage: Outage = { isDown: false }
) {
  const answer = async <T>(call: () => Promise<T>): Promise<T> => {
    if (outage.isDown) throw new Error("The database is down");
    return call();
  };
  return {
    // The check is the registry's only raw statement: the session, then the
    // account. Any other, such as a rate limit's, fails as on a stub without it.
    $queryRaw: (statement: unknown, sid: string, userId: string) =>
      answer(async () => {
        if (!String(statement).includes('"UserSession"')) {
          throw new Error("Not a statement of the session registry");
        }
        const found = await store.find({ userId, sid });
        if (found === null || found.record === "no-registry") return [];
        const none = {
          lastSeenAt: null,
          absoluteExpiresAt: null,
          revokedAt: null,
          reauthenticatedAt: null,
        };
        return [{ ...found.account, ...(found.record ?? none) }];
      }),
    userSession: {
      createMany: ({ data }: { readonly data: NewSession }) =>
        answer(() => store.open(data)),
      updateMany: ({
        where,
        data,
      }: {
        readonly where: SessionKey;
        readonly data:
          | { readonly lastSeenAt: Date }
          | { readonly reauthenticatedAt: Date }
          | {
              readonly revokedAt: Date;
              readonly revokedReason: RevocationReason;
            };
      }) =>
        answer(async () => {
          if ("reauthenticatedAt" in data) {
            const noted = await store.prove(where, data.reauthenticatedAt);
            return { count: noted ? 1 : 0 };
          }
          return "revokedAt" in data
            ? store.revoke(where, data.revokedReason, data.revokedAt)
            : store.touch(where, data.lastSeenAt);
        }),
      deleteMany: ({
        where,
      }: {
        readonly where: {
          readonly absoluteExpiresAt: { readonly lt: Date };
        };
      }) => answer(() => store.forgetExpired(where.absoluteExpiresAt.lt)),
    },
  } satisfies PrismaStubMembers;
}
