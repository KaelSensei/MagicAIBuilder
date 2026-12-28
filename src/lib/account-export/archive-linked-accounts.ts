/**
 * The accounts elsewhere that open this one, for the account archive (I-61
 * requirement 10.1): the columns read, and what the archive says of each.
 *
 * Identity context, pure. Never read: the columns that once held Google's
 * tokens. They are empty since I-61 slice 10, and their names stay out of the
 * `select`, so nothing written there again could leave.
 *
 * @module account-export/archive-linked-accounts
 */
import type { Prisma } from "@prisma/client";
import { z } from "zod";

/** A linked account's exported columns. */
export const LINKED_ACCOUNT = {
  provider: true,
  providerAccountId: true,
} as const satisfies Prisma.AccountSelect;

/** One linked account as the reader returns it, and as the archive publishes it. */
export type LinkedAccountRow = Prisma.AccountGetPayload<{
  select: typeof LINKED_ACCOUNT;
}>;

/** One account elsewhere that signs in to this one. */
export const archivedLinkedAccount = z.strictObject({
  /** "google". */
  provider: z.string(),
  /** The provider's own id of the player. It opens nothing. */
  providerAccountId: z.string(),
});

/** @returns the account as the archive publishes it */
export function linkedAccountOf({
  provider,
  providerAccountId,
}: LinkedAccountRow): z.infer<typeof archivedLinkedAccount> {
  return { provider, providerAccountId };
}
