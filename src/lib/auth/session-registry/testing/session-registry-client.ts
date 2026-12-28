/**
 * The members of the Prisma client that the session registry and `requireAuth`
 * use, answered by the in-memory session store, for tests that run the real
 * Auth.js callbacks and the real routes over `stubPrisma`.
 *
 * @module auth/session-registry/testing/session-registry-client
 */
import type { PrismaStubMembers } from "@/test/prisma-stub";
import type { StoredEvent } from "@/lib/auth/security-log/testing/in-memory-security-log";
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
  { store, eventLog }: InMemorySessionStore,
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
    // Every sign-in asks whether it needs a second step. Here nobody has one.
    totpFactor: { findUnique: async () => null },
    userSession: {
      createMany: ({ data }: { readonly data: NewSession }) =>
        answer(() => store.open(data)),
      updateMany: ({
        where,
        data,
      }: {
        readonly where:
          | SessionKey
          | {
              readonly userId: string;
              readonly deviceId: string;
              readonly sid: { readonly not: string };
            };
        readonly data:
          | { readonly lastSeenAt: Date }
          | { readonly reauthenticatedAt: Date }
          | {
              readonly revokedAt: Date;
              readonly revokedReason: RevocationReason;
            };
      }) =>
        answer(async () => {
          if ("deviceId" in where) {
            const { userId, deviceId, sid } = where;
            if (!("revokedAt" in data)) throw new Error("Not a replacement");
            return store.replace(
              { userId, sid: sid.not },
              deviceId,
              data.revokedAt
            );
          }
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
    securityEvent: {
      create: ({
        data: { userId, createdAt, ...event },
      }: {
        readonly data: Omit<StoredEvent, "at"> & { readonly createdAt: Date };
      }) => answer(() => eventLog.record(userId, { ...event, at: createdAt })),
      findMany: ({
        where: { userId, createdAt },
        take,
      }: {
        readonly where: {
          readonly userId: string;
          readonly createdAt: { readonly gte: Date };
        };
        readonly take: number;
      }) =>
        answer(async () => {
          const events = await eventLog.latest(userId, createdAt.gte, take);
          return (events ?? []).map(({ at, ...event }) => ({
            ...event,
            createdAt: at,
          }));
        }),
      deleteMany: ({
        where,
      }: {
        readonly where: { readonly createdAt: { readonly lt: Date } };
      }) => answer(() => eventLog.forget(where.createdAt.lt)),
    },
  } satisfies PrismaStubMembers;
}
