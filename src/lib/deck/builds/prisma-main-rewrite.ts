/**
 * Rewriting a deck's main build from one of its builds, in PostgreSQL (I-55 5.1, 5.3, 5.6).
 *
 * Deck building, part of the Prisma adapter of `deck-build-store.ts`. One transaction holds the deck
 * from the check of its lists to the last row, and writes the deck's cards with the very code of
 * `PATCH /api/decks/[id]/cards`. The deck's version moves, so a tab that read the deck before is
 * refused on its next card write.
 *
 * @module deck/builds/prisma-main-rewrite
 */
import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import { forEachSequential } from "@/lib/async/sequential";
import { syncDeckSearchRows } from "@/lib/community/deck-search/prisma-public-deck-search-store";
import { applyBulkEdit, deckVersionStep } from "@/lib/deck/deck-repository";
import { snapshotContent } from "@/lib/deck/deck-version";
import { prismaDeckVersionStore } from "@/lib/deck/prisma-snapshot-store";
import { storedListsOf } from "./deck-build-cards";
import type {
  DeckWithBuilds,
  MainRewrite,
  MainRewriteRequest,
  MainRewriteResult,
  PlayerBuild,
} from "./deck-build-store";
import { listsFingerprint } from "./lists-fingerprint";
import { buildsOf, separateBuildIds } from "./prisma-counted-builds";
import {
  addBuild,
  holdDeck,
  readWhole,
  replaceChanges,
} from "./prisma-build-rows";

/** Prisma's own is five seconds, which fifty builds written anew may pass on a busy database. */
const TRANSACTION_TIMEOUT_MS = 20_000;

/**
 * Stores what the rule answered; a throw leaves everything as it was.
 *
 * @param answer.marked - the ids of the builds assembled separately
 */
async function store(
  tx: Prisma.TransactionClient,
  { deckId, builds: stored }: DeckWithBuilds,
  {
    write,
    builds,
    brackets,
    newBuild,
    marked,
  }: MainRewrite & { readonly marked: readonly string[] }
): Promise<void> {
  await applyBulkEdit(tx, deckId, write);
  await tx.deck.update({
    where: { id: deckId },
    data: { ...brackets, ...deckVersionStep() },
  });
  await syncDeckSearchRows(tx, [deckId]);
  await forEachSequential(builds, ({ id, changes }) =>
    replaceChanges(tx, id, changes)
  );
  if (newBuild) {
    const others = stored.map(({ summary }) => summary);
    const { id } = await addBuild(tx, { deckId, others }, newBuild);
    const { takesMarkOf } = newBuild;
    if (takesMarkOf && marked.includes(takesMarkOf)) {
      await moveMark(tx, takesMarkOf, id);
    }
  }
}

/** Takes "assembled separately" off a build and gives it to another (8.2). */
async function moveMark(
  tx: Prisma.TransactionClient,
  from: string,
  to: string
): Promise<void> {
  await tx.deckBuild.updateMany({
    where: { id: from },
    data: { assembledSeparately: false },
  });
  await tx.deckBuild.updateMany({
    where: { id: to },
    data: { assembledSeparately: true },
  });
}

/** `DeckBuildStore.rewriteMain`, for a deck the caller found to be the player's. */
export async function rewriteMainRows<Refusal>(
  client: PrismaClient,
  build: PlayerBuild,
  request: MainRewriteRequest<Refusal>
): Promise<MainRewriteResult<Refusal>> {
  // Read before the transaction, which PostgreSQL ends at the first statement that fails: the
  // column may still be to come.
  const marked = await separateBuildIds(
    client,
    buildsOf(build.userId, [build.deckId])
  );
  return client.$transaction(
    async (tx): Promise<MainRewriteResult<Refusal>> => {
      const { userId, deckId, buildId } = build;
      if (!(await holdDeck(tx, build))) return { kind: "not-found" };
      const [held] = await readWhole(tx, userId, [deckId]);
      if (!held?.builds.some(({ summary }) => summary.id === buildId)) {
        return { kind: "not-found" };
      }
      if (listsFingerprint(held) !== request.listsFingerprint) {
        return { kind: "stale" };
      }
      const answer = request.rewrite(storedListsOf(held));
      if ("refusal" in answer) {
        return { kind: "refused", refusal: answer.refusal };
      }
      const { snapshotName: name } = request;
      const snapshotId =
        name === null
          ? null
          : await prismaDeckVersionStore(tx).createSnapshot({
              deckId,
              name,
              ...snapshotContent({
                commanderId: null,
                cards: held.main.cards,
              }),
            });
      await store(tx, held, { ...answer, marked });
      const [now] = await readWhole(tx, userId, [deckId]);
      return {
        kind: "rewritten",
        snapshotId,
        listsFingerprint: listsFingerprint(now),
      };
    },
    { timeout: TRANSACTION_TIMEOUT_MS }
  );
}
