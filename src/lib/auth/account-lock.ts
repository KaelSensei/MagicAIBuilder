/**
 * Holds an account's row, so that two changes of what opens it run one after
 * the other: neither a limit nor the last way in can be passed by a race.
 *
 * Identity context, infrastructure. **Whatever adds or takes away a way in must
 * hold that row**, as an update of `User.password` does by itself.
 *
 * @module auth/account-lock
 */
import "server-only";
import type { Prisma } from "@prisma/client";

/**
 * Holds the account's row until the transaction ends.
 *
 * @returns whether it has a password, or null when it is gone
 */
export async function lockAccount(
  tx: Prisma.TransactionClient,
  userId: string
) {
  const [account] = await tx.$queryRaw<{ readonly hasPassword: boolean }[]>`
    SELECT "password" IS NOT NULL AS "hasPassword"
    FROM "User" WHERE "id" = ${userId} FOR NO KEY UPDATE`;
  return account ?? null;
}
