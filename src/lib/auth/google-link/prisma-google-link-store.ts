/**
 * The PostgreSQL adapter of the Google link store.
 *
 * Identity context, infrastructure. A link holds the account's row, so two at
 * once run one after the other. No token of Google's is ever written.
 *
 * @module auth/google-link/prisma-google-link-store
 */
import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import { lockAccount } from "@/lib/auth/account-lock";
import { prismaSecurityLog } from "@/lib/auth/security-log/prisma-security-log";
import { prisma } from "@/lib/db/prisma";
import { isUniqueViolation } from "@/lib/db/prisma-errors";
import type {
  GoogleLink,
  GoogleLinkStore,
  LinkResult,
  VerifiedAddress,
} from "./google-link-store";

/** The provider's name and type in `Account`, as Auth.js writes them. */
const GOOGLE = { provider: "google", type: "oidc" } as const;

/** The condition and the write are one statement: of two at once, one writes the line. */
async function noteVerifiedIn(
  tx: Prisma.TransactionClient,
  { userId, address, place, at }: VerifiedAddress
): Promise<void> {
  const { count } = await tx.user.updateMany({
    where: { id: userId, email: address, emailVerified: null },
    data: { emailVerified: at },
  });
  if (count === 0) return;
  await prismaSecurityLog(tx).record(userId, {
    type: "email-verified",
    method: null,
    ...place,
    at,
  });
}

async function linkLocked(
  tx: Prisma.TransactionClient,
  { userId, googleId, verifiedAddress, place, at }: GoogleLink
): Promise<LinkResult> {
  if ((await lockAccount(tx, userId)) === null) return "no-account";
  const { provider } = GOOGLE;
  const known = await tx.account.findMany({
    where: { provider, OR: [{ userId }, { providerAccountId: googleId }] },
    select: { userId: true },
  });
  if (known.some((row) => row.userId === userId)) return "already-linked";
  if (known.length > 0) return "taken";

  await tx.account.create({
    data: { userId, ...GOOGLE, providerAccountId: googleId },
  });
  await prismaSecurityLog(tx).record(userId, {
    type: "google-linked",
    method: null,
    ...place,
    at,
  });
  if (verifiedAddress !== null) {
    await noteVerifiedIn(tx, { userId, address: verifiedAddress, place, at });
  }
  return "linked";
}

/**
 * Builds the store on a Prisma client.
 *
 * @param client - the client to write through: the app's, or a test's
 */
export function prismaGoogleLinkStore(
  client: Pick<PrismaClient, "$transaction">
): GoogleLinkStore {
  return {
    link: async (link) => {
      try {
        return await client.$transaction((tx) => linkLocked(tx, link));
      } catch (error) {
        // Another account took the identity meanwhile: this one's row is held.
        if (!isUniqueViolation(error)) throw error;
        return "taken";
      }
    },
    noteVerified: (verified) =>
      client.$transaction((tx) => noteVerifiedIn(tx, verified)),
  };
}

/** The store the app keeps Google identities in. */
export const googleLinkStore = prismaGoogleLinkStore(prisma);
