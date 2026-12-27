/**
 * The in-memory fake of the `SessionStore` port. Tests only.
 *
 * @module auth/session-registry/testing/in-memory-session-store
 */
import type {
  NewSession,
  RevocationReason,
  SessionAccount,
  SessionStore,
} from "@/lib/auth/session-registry/session-store";

/** One row, with what the store writes after the session opened. */
export interface StoredSession extends NewSession {
  readonly lastSeenAt: Date;
  readonly revokedAt: Date | null;
  readonly revokedReason: RevocationReason | null;
}

/** The fake, with the calls a test sets it up and reads it with. */
export interface InMemorySessionStore {
  readonly store: SessionStore;
  readonly addAccount: (account: SessionAccount) => void;
  /** Deletes an account and, as the schema's cascade does, its sessions. */
  readonly deleteAccount: (userId: string) => void;
  readonly sessions: () => readonly StoredSession[];
}

/** An account's own columns, for a test that only cares about its id. */
export function aSessionAccount(id: string): SessionAccount {
  return {
    id,
    name: "Ada",
    email: `${id}@test.com`,
    image: null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    onboardingDone: true,
  };
}

/** Builds an empty store. */
export function inMemorySessionStore(): InMemorySessionStore {
  const accounts = new Map<string, SessionAccount>();
  const rows = new Map<string, StoredSession>();

  return {
    addAccount: (account) => void accounts.set(account.id, account),
    deleteAccount: (userId) => {
      accounts.delete(userId);
      for (const row of rows.values()) {
        if (row.userId === userId) rows.delete(row.sid);
      }
    },
    sessions: () => [...rows.values()],
    store: {
      find: async ({ userId, sid }) => {
        const account = accounts.get(userId);
        if (account === undefined) return null;
        const row = rows.get(sid);
        if (row?.userId !== userId) return { account, record: null };
        const { lastSeenAt, absoluteExpiresAt, revokedAt, reauthenticatedAt } =
          row;
        return {
          account,
          record: {
            lastSeenAt,
            absoluteExpiresAt,
            revokedAt,
            reauthenticatedAt,
          },
        };
      },
      open: async (session) => {
        if (!accounts.has(session.userId)) throw new Error("No such account");
        if (rows.has(session.sid)) return;
        rows.set(session.sid, {
          ...session,
          lastSeenAt: session.createdAt,
          revokedAt: null,
          revokedReason: null,
        });
      },
      touch: async ({ userId, sid }, now) => {
        const row = rows.get(sid);
        if (row?.userId !== userId || row.revokedAt !== null) return;
        if (row.lastSeenAt < now) rows.set(sid, { ...row, lastSeenAt: now });
      },
      prove: async ({ userId, sid }, now) => {
        const row = rows.get(sid);
        if (row?.userId !== userId || row.revokedAt !== null) return false;
        rows.set(sid, { ...row, reauthenticatedAt: now });
        return true;
      },
      revoke: async ({ userId, sid }, reason, now) => {
        const row = rows.get(sid);
        if (row?.userId !== userId || row.revokedAt !== null) return;
        rows.set(sid, { ...row, revokedAt: now, revokedReason: reason });
      },
      forgetExpired: async (before) => {
        for (const row of rows.values()) {
          if (row.absoluteExpiresAt < before) rows.delete(row.sid);
        }
      },
    },
  };
}
