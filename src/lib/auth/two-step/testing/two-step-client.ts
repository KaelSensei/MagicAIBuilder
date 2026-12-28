/**
 * The members of the Prisma client that a sign-in with two steps uses, answered
 * by the in-memory stores, for tests that run the real Auth.js route over
 * `stubPrisma`.
 *
 * @module auth/two-step/testing/two-step-client
 */
import type { PrismaStubMembers } from "@/test/prisma-stub";
import type { PendingSignIn } from "@/lib/auth/two-step/pending-sign-in";
import type { InMemoryTwoStep } from "./in-memory-two-step-store";

interface TokenWhere {
  readonly tokenHash: string;
  readonly expiresAt: { readonly gt: Date };
}

/** What `spendStep` sends. */
interface StepUpdate {
  readonly where: {
    readonly userId: string;
    readonly secretCiphertext: string;
    readonly lastAcceptedStep: { readonly lt: number };
  };
}

const counted = (isDone: boolean) => ({ count: isDone ? 1 : 0 });

/** @returns the stub's members, and the answer to the statement that closes a pending sign-in */
export function twoStepClient({ store, pending, waiting }: InMemoryTwoStep) {
  const now = () => new Date();
  return {
    closePending: async (tokenHash: string) => {
      const row = waiting().find((one) => one.tokenHash === tokenHash);
      const closed = await pending.close(tokenHash, now());
      return closed && row ? [{ ...closed, expiresAt: row.expiresAt }] : [];
    },
    members: {
      totpFactor: {
        findUnique: ({
          where,
        }: {
          readonly where: { readonly userId: string };
        }) => store.factorOf(where.userId),
        updateMany: async ({ where }: StepUpdate) => {
          const { userId, secretCiphertext, lastAcceptedStep } = where;
          const step = lastAcceptedStep.lt;
          const spend = { userId, secretCiphertext, step, resealed: null };
          return counted(await store.spendStep(spend));
        },
      },
      pendingSignIn: {
        create: ({ data }: { readonly data: PendingSignIn }) =>
          pending.open(data, now()),
        deleteMany: async () => ({ count: 0 }),
        findFirst: async ({ where }: { readonly where: TokenWhere }) => {
          const user = await pending.holderOf(
            where.tokenHash,
            where.expiresAt.gt
          );
          return user && { user };
        },
        updateMany: async ({ where }: { readonly where: TokenWhere }) =>
          counted(
            await pending.takeAttempt(where.tokenHash, where.expiresAt.gt)
          ),
      },
      recoveryCode: {
        updateMany: async ({
          where: { userId, codeHash },
        }: {
          readonly where: {
            readonly userId: string;
            readonly codeHash: string;
          };
        }) => {
          const place = { browser: null, os: null, country: null };
          const change = { place, at: now() };
          return counted(
            await store.spendRecoveryCode(userId, codeHash, change)
          );
        },
      },
    } satisfies PrismaStubMembers,
  };
}
