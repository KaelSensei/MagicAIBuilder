/**
 * The account's passkeys, for the account archive (I-61 requirement 10.3): the
 * columns read, and what the archive says of each.
 *
 * Identity context, pure. Never read: the credential id, the public key and the
 * signature counter. They are what the site checks a sign-in with, and are of
 * no use to the player: the private key never left their device.
 *
 * @module account-export/archive-passkeys
 */
import type { Prisma } from "@prisma/client";
import { z } from "zod";

/** A passkey's exported columns. */
export const PASSKEY = {
  name: true,
  backedUp: true,
  createdAt: true,
  lastUsedAt: true,
} as const satisfies Prisma.PasskeySelect;

/** One passkey as the reader returns it. */
export type PasskeyRow = Prisma.PasskeyGetPayload<{ select: typeof PASSKEY }>;

const instant = z.iso.datetime();

/** One passkey that opens the account. */
export const archivedPasskey = z.strictObject({
  name: z.string(),
  /** Synced between the player's devices. */
  backedUp: z.boolean(),
  createdAt: instant,
  /** Null until it signs in. */
  lastUsedAt: instant.nullable(),
});

/** @returns the passkey as the archive publishes it */
export function passkeyOf(row: PasskeyRow): z.infer<typeof archivedPasskey> {
  return {
    name: row.name,
    backedUp: row.backedUp,
    createdAt: row.createdAt.toISOString(),
    lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
  };
}
