/**
 * Reads an account's two-step sign-in for its archive, never the app's secret
 * nor a digest of a code (I-61 requirement 10.3).
 *
 * Identity context, adapter.
 *
 * @module account-export/prisma-two-step-row
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";
import { TOTP_FACTOR, type TwoStepRow } from "./archive-two-step";
import { noneBeforeTheTable } from "./none-before-the-table";

/** The account's authenticator app, and how many recovery codes are left. */
export async function readTwoStep(userId: string): Promise<TwoStepRow | null> {
  const [[factor], unused] = await Promise.all([
    noneBeforeTheTable(
      prisma.totpFactor.findMany({ where: { userId }, select: TOTP_FACTOR })
    ),
    noneBeforeTheTable(
      prisma.recoveryCode.findMany({
        where: { userId, usedAt: null },
        select: { createdAt: true },
      })
    ),
  ]);
  return factor ? { ...factor, recoveryCodesLeft: unused.length } : null;
}
