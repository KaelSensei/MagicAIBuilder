/**
 * The PostgreSQL adapter of two-step sign-in.
 *
 * Identity context, infrastructure. Turning it on or off and renewing the codes
 * hold the account's row first (`account-lock.ts`), so that they run one after
 * the other, and after a change of what else opens the account.
 *
 * @module auth/two-step/prisma-two-step-store
 */
import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import { lockAccount } from "@/lib/auth/account-lock";
import type { SecurityEventType } from "@/lib/auth/security-log/security-log";
import { prismaSecurityLog } from "@/lib/auth/security-log/prisma-security-log";
import { prismaOwnSessions } from "@/lib/auth/session-registry/prisma-own-sessions";
import { prisma } from "@/lib/db/prisma";
import { isMissingTable } from "@/lib/db/prisma-errors";
import type { SealedSecret } from "./secret-box";
import type {
  Change,
  Confirmation,
  TurningOff,
  TwoStepStore,
} from "./two-step-store";

interface Renewal extends Change {
  readonly userId: string;
  readonly codeHashes: readonly string[];
}

/** Answers `fallback` while the site runs before the migration of the tables. */
async function beforeTheTables<Value, Fallback>(
  call: Promise<Value>,
  fallback: Fallback
): Promise<Value | Fallback> {
  try {
    return await call;
  } catch (error) {
    if (!isMissingTable(error)) throw error;
    return fallback;
  }
}

function log(
  client: Pick<PrismaClient, "securityEvent">,
  userId: string,
  { type, place, at }: Change & { readonly type: SecurityEventType }
): Promise<void> {
  const { browser, os, country } = place;
  return prismaSecurityLog(client).record(userId, {
    type,
    method: null,
    browser,
    os,
    country,
    at,
  });
}

async function replaceCodes(
  tx: Prisma.TransactionClient,
  { userId, at }: { readonly userId: string; readonly at: Date },
  codeHashes: readonly string[]
): Promise<void> {
  await tx.recoveryCode.deleteMany({ where: { userId } });
  await tx.recoveryCode.createMany({
    data: codeHashes.map((codeHash) => ({ userId, codeHash, createdAt: at })),
  });
}

async function beginLocked(
  tx: Prisma.TransactionClient,
  userId: string,
  { secret, at }: { readonly secret: SealedSecret; readonly at: Date }
) {
  await lockAccount(tx, userId);
  const factor = await tx.totpFactor.findUnique({
    where: { userId },
    select: { confirmedAt: true },
  });
  if (factor?.confirmedAt) return "already-on";
  const data = { ...secret, createdAt: at };
  await tx.totpFactor.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });
  return "begun";
}

async function renewLocked(
  tx: Prisma.TransactionClient,
  { userId, codeHashes, place, at }: Renewal
): Promise<boolean> {
  await lockAccount(tx, userId);
  const isOn = await tx.totpFactor.count({
    where: { userId, confirmedAt: { not: null } },
  });
  if (isOn === 0) return false;
  await replaceCodes(tx, { userId, at }, codeHashes);
  await log(tx, userId, { type: "recovery-codes-renewed", place, at });
  return true;
}

async function confirmLocked(
  tx: Prisma.TransactionClient,
  confirmation: Confirmation
) {
  const { userId, sid, secretCiphertext, step, place, at } = confirmation;
  await lockAccount(tx, userId);
  const { count } = await tx.totpFactor.updateMany({
    where: { userId, secretCiphertext, confirmedAt: null },
    data: { confirmedAt: at, lastAcceptedStep: step },
  });
  if (count === 0) return null;
  await replaceCodes(tx, { userId, at }, confirmation.codeHashes);
  const ended = confirmation.endOtherSessions
    ? await prismaOwnSessions(tx).endOthers({ userId, sid }, at)
    : 0;
  await log(tx, userId, { type: "two-step-on", place, at });
  return { ended };
}

async function turnOffLocked(
  tx: Prisma.TransactionClient,
  { userId, sid, endOtherSessions, place, at }: TurningOff
) {
  await lockAccount(tx, userId);
  const { count } = await tx.totpFactor.deleteMany({
    where: { userId, confirmedAt: { not: null } },
  });
  if (count === 0) return null;
  await tx.recoveryCode.deleteMany({ where: { userId } });
  await tx.pendingSignIn.deleteMany({ where: { userId } });
  const ended = endOtherSessions
    ? await prismaOwnSessions(tx).endOthers({ userId, sid }, at)
    : 0;
  await log(tx, userId, { type: "two-step-off", place, at });
  return { ended };
}

/**
 * Builds the store on a Prisma client.
 *
 * @param client - the client to read and write through: the app's, or a test's
 */
export function prismaTwoStepStore(
  client: Pick<PrismaClient, "$transaction" | "totpFactor" | "recoveryCode">
): TwoStepStore {
  return {
    factorOf: (userId) =>
      beforeTheTables(
        client.totpFactor.findUnique({
          where: { userId },
          select: { secretCiphertext: true, keyId: true, confirmedAt: true },
        }),
        null
      ),
    statusOf: (userId) =>
      beforeTheTables(
        Promise.all([
          client.totpFactor.count({
            where: { userId, confirmedAt: { not: null } },
          }),
          client.recoveryCode.count({ where: { userId, usedAt: null } }),
        ]).then(([factors, recoveryCodesLeft]) => ({
          isOn: factors > 0,
          recoveryCodesLeft,
        })),
        null
      ),
    begin: (userId, secret, at) =>
      beforeTheTables(
        client.$transaction((tx) => beginLocked(tx, userId, { secret, at })),
        "not-ready" as const
      ),
    confirm: (confirmation) =>
      client.$transaction((tx) => confirmLocked(tx, confirmation)),
    async spendStep({ userId, secretCiphertext, step, resealed }) {
      // One statement: PostgreSQL reads the last step again after another update.
      const { count } = await client.totpFactor.updateMany({
        where: {
          userId,
          secretCiphertext,
          confirmedAt: { not: null },
          lastAcceptedStep: { lt: step },
        },
        data: { lastAcceptedStep: step, ...resealed },
      });
      return count > 0;
    },
    spendRecoveryCode: (userId, codeHash, { place, at }) =>
      client.$transaction(async (tx) => {
        const { count } = await tx.recoveryCode.updateMany({
          where: { userId, codeHash, usedAt: null },
          data: { usedAt: at },
        });
        if (count === 0) return false;
        await log(tx, userId, { type: "recovery-code-used", place, at });
        return true;
      }),
    renewRecoveryCodes: (userId, codeHashes, change) =>
      client.$transaction((tx) =>
        renewLocked(tx, { userId, codeHashes, ...change })
      ),
    turnOff: (request) =>
      client.$transaction((tx) => turnOffLocked(tx, request)),
  };
}

/** The store the app reads. */
export const twoStepStore = prismaTwoStepStore(prisma);
