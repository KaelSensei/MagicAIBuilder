/**
 * The members of the Prisma client that Auth.js's adapter and the Google link
 * store use, over rows in memory, for tests that run the real `/api/auth` route
 * over `stubPrisma`.
 *
 * It checks no rule of the store: the contract does, on PostgreSQL too. It is
 * here so that the whole round trip runs, columns included.
 *
 * @module auth/google-link/testing/google-accounts-client
 */
import type { PrismaStubMembers } from "@/test/prisma-stub";
import type { InMemoryChallengeStore } from "@/lib/auth/passkeys/testing/in-memory-challenge-store";
import type { StoredChallenge } from "@/lib/auth/passkeys/challenge";
import type { sessionRegistryClient } from "@/lib/auth/session-registry/testing/session-registry-client";

/** A row of `User`, as far as a sign-in reads it. */
export interface UserRow {
  readonly id: string;
  readonly name: string | null;
  readonly email: string;
  readonly emailVerified: Date | null;
  readonly image: string | null;
  readonly password: string | null;
}

/** A row of `Account`, with whatever column was written. */
export interface AccountRow {
  readonly userId: string;
  readonly provider: string;
  readonly providerAccountId: string;
}

/** The rows a test sets up and reads. */
export interface GoogleAccountRows {
  readonly users: Map<string, UserRow>;
  readonly accounts: AccountRow[];
}

/** What identifies a row of `Account`. */
interface AccountKey {
  readonly provider_providerAccountId: Omit<AccountRow, "userId">;
}

/**
 * @param onUserCreated - runs after Auth.js makes an account, for the registry
 *   to know it as the database would
 */
export function googleAccountsClient(
  { users, accounts }: GoogleAccountRows,
  challenges: InMemoryChallengeStore,
  sessions: ReturnType<typeof sessionRegistryClient>,
  onUserCreated: (userId: string) => void
) {
  let created = 0;
  const members = {
    ...sessions,
    $queryRaw: async (statement: unknown, first: string, second: string) => {
      const text = String(statement);
      if (text.includes('"AuthChallenge"')) {
        const taken = await challenges.consume(first);
        return taken ? [taken] : [];
      }
      if (text.includes("FOR NO KEY UPDATE")) {
        const user = users.get(first);
        return user ? [{ hasPassword: user.password !== null }] : [];
      }
      return sessions.$queryRaw(statement, first, second);
    },
    authChallenge: {
      create: ({ data }: { readonly data: StoredChallenge }) =>
        challenges.issue(data, new Date(0)),
      deleteMany: async () => ({ count: 0 }),
    },
    user: {
      findUnique: async ({
        where,
      }: {
        readonly where: { readonly id?: string; readonly email?: string };
      }) =>
        [...users.values()].find(
          ({ id, email }) => id === where.id || email === where.email
        ) ?? null,
      create: async ({
        data,
      }: {
        readonly data: Omit<UserRow, "id" | "password">;
      }) => {
        created += 1;
        const row = { ...data, id: `made-${created}`, password: null };
        users.set(row.id, row);
        onUserCreated(row.id);
        return row;
      },
      updateMany: async ({
        where,
        data,
      }: {
        readonly where: Pick<UserRow, "id" | "email" | "emailVerified">;
        readonly data: Pick<UserRow, "emailVerified">;
      }) => {
        const user = users.get(where.id);
        if (user?.email !== where.email) return { count: 0 };
        if (user.emailVerified !== where.emailVerified) return { count: 0 };
        users.set(user.id, { ...user, ...data });
        return { count: 1 };
      },
    },
    account: {
      findUnique: async ({ where }: { readonly where: AccountKey }) => {
        const { provider, providerAccountId } =
          where.provider_providerAccountId;
        const row = accounts.find(
          (one) =>
            one.provider === provider &&
            one.providerAccountId === providerAccountId
        );
        return row ? { ...row, user: users.get(row.userId) } : null;
      },
      findMany: async ({
        where,
      }: {
        readonly where: {
          readonly provider: string;
          readonly OR: readonly Partial<AccountRow>[];
        };
      }) =>
        accounts.filter(
          (row) =>
            row.provider === where.provider &&
            where.OR.some(
              ({ userId, providerAccountId }) =>
                row.userId === userId ||
                row.providerAccountId === providerAccountId
            )
        ),
      create: async ({ data }: { readonly data: AccountRow }) => {
        accounts.push(data);
        return data;
      },
    },
  };
  return {
    ...members,
    $transaction: (run: (tx: typeof members) => Promise<unknown>) =>
      run(members),
  } satisfies PrismaStubMembers;
}
