/**
 * The PostgreSQL adapter of the credentials port.
 *
 * Identity context, infrastructure.
 *
 * @module auth/reauthentication/prisma-credentials-store
 */
import "server-only";
import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { CredentialsStore } from "./credentials-store";

/**
 * Builds the store on a Prisma client.
 *
 * @param client - the client to read through: the app's, or a test's
 */
export function prismaCredentialsStore(
  client: Pick<PrismaClient, "user">
): CredentialsStore {
  return {
    credentialsOf: async (userId) => {
      const user = await client.user.findUnique({
        where: { id: userId },
        select: { email: true, password: true },
      });
      return user && { email: user.email, passwordHash: user.password };
    },
  };
}

/** The store the app reads credentials through. */
export const credentialsStore = prismaCredentialsStore(prisma);
