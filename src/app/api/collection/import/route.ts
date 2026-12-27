/**
 * `POST /api/collection/import`: writes the changes a signed-in player confirmed
 * on the import preview (I-26), all of them or none. See `handle-import.ts` for
 * what it answers.
 *
 * @module api/collection/import
 */
import { requireAuth } from "@/lib/auth/helpers";
import { collectionImportStore } from "@/lib/collection/import/prisma-import-store";
import { checkRateLimit } from "@/lib/rate-limit";
import { collectionImportHandler } from "./handle-import";

/** An import can write 20,000 rows; the store gives its transaction 45 seconds. */
export const maxDuration = 60;

const importCollection = collectionImportHandler({
  requireAuth,
  store: collectionImportStore,
  admit: (userId) => checkRateLimit("collection-import", userId),
});

export async function POST(request: Request): Promise<Response> {
  return importCollection(request);
}
