/**
 * The account's two-step sign-in, for the account archive (I-61 requirement
 * 10.3): since when it is on, and how many recovery codes are left.
 *
 * Identity context, pure. Never read: the secret of the authenticator app and
 * the digests of the recovery codes. They are what a sign-in is checked with.
 *
 * @module account-export/archive-two-step
 */
import type { Prisma } from "@prisma/client";
import { z } from "zod";

/** The exported column of an account's app. */
export const TOTP_FACTOR = {
  confirmedAt: true,
} as const satisfies Prisma.TotpFactorSelect;

/** An account's app as the reader returns it, with its unused recovery codes. */
export type TwoStepRow = Prisma.TotpFactorGetPayload<{
  select: typeof TOTP_FACTOR;
}> & { readonly recoveryCodesLeft: number };

/** Two-step sign-in, on. */
export const archivedTwoStep = z.strictObject({
  onSince: z.iso.datetime(),
  recoveryCodesLeft: z.number().int().min(0),
});

/** @returns what the archive says, or null for an account that has it off */
export function twoStepOf(
  row: TwoStepRow | null
): z.infer<typeof archivedTwoStep> | null {
  // An app added but never confirmed asks for nothing at sign-in.
  if (!row?.confirmedAt) return null;
  return {
    onSince: row.confirmedAt.toISOString(),
    recoveryCodesLeft: row.recoveryCodesLeft,
  };
}
