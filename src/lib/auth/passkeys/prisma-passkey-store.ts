/**
 * The PostgreSQL adapter of the passkey store.
 *
 * Identity context, infrastructure. Adding and removing first lock the
 * account's row, so that two at once run one after the other: neither the limit
 * nor the last way in can be passed by a race. **Whatever takes another way in
 * away must lock that row too**, as an update of `User.password` does.
 *
 * @module auth/passkeys/prisma-passkey-store
 */
import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import { prismaSecurityLog } from "@/lib/auth/security-log/prisma-security-log";
import { prismaOwnSessions } from "@/lib/auth/session-registry/prisma-own-sessions";
import { prisma } from "@/lib/db/prisma";
import { isMissingTable, isUniqueViolation } from "@/lib/db/prisma-errors";
import {
  MAX_PASSKEYS,
  type PasskeyRemoval,
  type PasskeyStore,
  type PasskeyToAdd,
  type PasskeyUse,
  type RemovalOutcome,
} from "./passkey-store";
import { isLastWayIn } from "./ways-in";

/** The columns its owner sees. */
const OWN_PASSKEY = {
  id: true,
  name: true,
  backedUp: true,
  createdAt: true,
  lastUsedAt: true,
} as const satisfies Prisma.PasskeySelect;

const OWNER = {
  id: true,
  email: true,
  name: true,
  image: true,
} as const satisfies Prisma.UserSelect;

/** Answers `fallback` while the site runs before the migration of the table. */
async function beforeTheTable<Value, Fallback>(
  read: Promise<Value>,
  fallback: Fallback
): Promise<Value | Fallback> {
  try {
    return await read;
  } catch (error) {
    if (!isMissingTable(error)) throw error;
    return fallback;
  }
}

/**
 * Holds the account's row until the transaction ends.
 *
 * @returns whether it has a password, or null when it is gone
 */
async function lockAccount(tx: Prisma.TransactionClient, userId: string) {
  const [account] = await tx.$queryRaw<{ readonly hasPassword: boolean }[]>`
    SELECT "password" IS NOT NULL AS "hasPassword"
    FROM "User" WHERE "id" = ${userId} FOR NO KEY UPDATE`;
  return account ?? null;
}

async function addLocked(
  tx: Prisma.TransactionClient,
  { place, at, ...passkey }: PasskeyToAdd
) {
  const { userId } = passkey;
  if ((await lockAccount(tx, userId)) === null) {
    return { status: "no-account" } as const;
  }
  if ((await tx.passkey.count({ where: { userId } })) >= MAX_PASSKEYS) {
    return { status: "too-many" } as const;
  }
  const added = await tx.passkey.create({
    data: { ...passkey, transports: [...passkey.transports], createdAt: at },
    select: OWN_PASSKEY,
  });
  await prismaSecurityLog(tx).record(userId, {
    type: "passkey-added",
    method: null,
    ...place,
    at,
  });
  return { status: "added", passkey: added } as const;
}

async function removeLocked(
  tx: Prisma.TransactionClient,
  { userId, sid, id, endOtherSessions, place, at }: PasskeyRemoval
): Promise<RemovalOutcome> {
  const account = await lockAccount(tx, userId);
  const passkeys = await tx.passkey.findMany({
    where: { userId },
    select: { id: true },
  });
  if (account === null || !passkeys.some((passkey) => passkey.id === id)) {
    return { status: "not-found" };
  }
  const hasGoogle = (await tx.account.count({ where: { userId } })) > 0;
  const { hasPassword } = account;
  if (isLastWayIn(passkeys.length, { hasPassword, hasGoogle })) {
    return { status: "last-way-in" };
  }

  await tx.passkey.delete({ where: { id } });
  const ended = endOtherSessions
    ? await prismaOwnSessions(tx).endOthers({ userId, sid }, at)
    : 0;
  await prismaSecurityLog(tx).record(userId, {
    type: "passkey-removed",
    method: null,
    ...place,
    at,
  });
  return { status: "removed", ended };
}

/** The comparison and the write are one statement: of two copies used at once, one is refused. */
async function noteUse(
  { passkey }: Pick<PrismaClient, "passkey">,
  { id, counter, backedUp, at }: PasskeyUse
) {
  const { count } = await passkey.updateMany({
    where: {
      id,
      OR: [
        { counter: { lt: counter } },
        ...(counter === 0 ? [{ counter: 0 }] : []),
      ],
    },
    data: { counter, backedUp, lastUsedAt: at },
  });
  if (count > 0) return "noted";
  return (await passkey.count({ where: { id } })) > 0 ? "backwards" : "gone";
}

/**
 * Builds the store on a Prisma client.
 *
 * @param client - the client to read and write through: the app's, or a test's
 */
export function prismaPasskeyStore(
  client: Pick<PrismaClient, "$transaction" | "passkey" | "user">
): PasskeyStore {
  return {
    waysIn: (userId) =>
      beforeTheTable(
        client.user
          .findUnique({
            where: { id: userId },
            select: {
              password: true,
              accounts: { select: { id: true }, take: 1 },
              passkeys: { select: OWN_PASSKEY, orderBy: { createdAt: "asc" } },
            },
          })
          .then(
            (user) =>
              user && {
                hasPassword: user.password !== null,
                hasGoogle: user.accounts.length > 0,
                passkeys: user.passkeys,
              }
          ),
        null
      ),
    credentialsOf: (userId) =>
      beforeTheTable(
        client.passkey.findMany({
          where: { userId },
          select: { credentialId: true, transports: true },
        }),
        []
      ),
    find: async (credentialId) => {
      const found = await client.passkey.findUnique({
        where: { credentialId },
        select: {
          id: true,
          credentialId: true,
          publicKey: true,
          transports: true,
          user: { select: OWNER },
        },
      });
      if (found === null) return null;
      const { user: owner, publicKey, ...passkey } = found;
      return { ...passkey, publicKey: new Uint8Array(publicKey), owner };
    },
    add: async (passkey) => {
      try {
        return await client.$transaction((tx) => addLocked(tx, passkey));
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        return { status: "already-registered" };
      }
    },
    rename: async (userId, id, name) => {
      const { count } = await client.passkey.updateMany({
        where: { id, userId },
        data: { name },
      });
      return count > 0;
    },
    noteUse: (use) => noteUse(client, use),
    remove: (removal) => client.$transaction((tx) => removeLocked(tx, removal)),
  };
}

/** The store the app keeps passkeys in. */
export const passkeyStore = prismaPasskeyStore(prisma);
