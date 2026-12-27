/**
 * The PostgreSQL adapter of the password hash store port.
 *
 * Identity context, infrastructure. The update is raw SQL on purpose: a Prisma
 * update sets `updatedAt`, which the sitemap publishes as the date a public
 * profile last changed.
 *
 * @module auth/prisma-password-hash-store
 */
import "server-only";
import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { PasswordHashStore } from "./password-hash-store";

/**
 * Builds the store on a Prisma client.
 *
 * @param client - the client to write through: the app's, or a test's
 */
export function prismaPasswordHashStore(
  client: Pick<PrismaClient, "$executeRaw">
): PasswordHashStore {
  return {
    replaceHash: async ({ userId, currentHash, newHash }) => {
      const replaced = await client.$executeRaw`
        UPDATE "User" SET "password" = ${newHash}
        WHERE "id" = ${userId} AND "password" = ${currentHash}`;
      return replaced > 0;
    },
  };
}

/** The store the app replaces password hashes through. */
export const passwordHashStore = prismaPasswordHashStore(prisma);
