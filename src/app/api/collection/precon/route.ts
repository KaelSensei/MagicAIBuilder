/**
 * `POST /api/collection/precon`: adds a published precon's box to the signed-in
 * player's collection, or takes it back (I-17, "I bought this precon"). See
 * `handle-precon-box.ts` for what it answers.
 *
 * @module api/collection/precon
 */
import { requireAuth } from "@/lib/auth/helpers";
import { collectionImportStore } from "@/lib/collection/import/prisma-import-store";
import { PUBLISHED_PRECONS } from "@/lib/precon/published-precons";
import { checkRateLimit } from "@/lib/rate-limit";
import { platformCardsFromCache } from "@/lib/scryfall/platform-card-reader";
import { preconBoxHandler } from "./handle-precon-box";

/** The store gives its transaction 45 seconds. */
export const maxDuration = 60;

const REQUESTS_PER_MINUTE = 10;
const MINUTE_MS = 60_000;

const changeBox = preconBoxHandler({
  requireAuth,
  store: collectionImportStore,
  catalogue: PUBLISHED_PRECONS,
  cards: platformCardsFromCache,
  admit: (userId) =>
    checkRateLimit(
      `collection-precon:${userId}`,
      REQUESTS_PER_MINUTE,
      MINUTE_MS
    ),
});

export async function POST(request: Request): Promise<Response> {
  return changeBox(request);
}
