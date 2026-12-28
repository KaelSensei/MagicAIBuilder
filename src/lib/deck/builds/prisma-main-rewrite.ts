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
import {
  addBuild,
  holdDeck,
  readWhole,
  replaceChanges,
} from "./prisma-build-rows";

/** Prisma's own is five seconds, which fifty builds written anew may pass on a busy database. */
const TRANSACTION_TIMEOUT_MS = 20_000;

/** Stores what the rule answered; a throw leaves everything as it was. */
async function store(
  tx: Prisma.TransactionClient,
  { deckId, builds: stored }: DeckWithBuilds,
  { write, builds, brackets, newBuild }: MainRewrite
): Promise<void> {
  await applyBulkEdit(tx, deckId, write);
  await tx.deck.update({
    where: { id: deckId },
    data: { ...brackets, ...deckVersionStep() },
  });
  await forEachSequential(builds, ({ id, changes }) =>
    replaceChanges(tx, id, changes)
  );
  if (newBuild) {
    const others = stored.map(({ summary }) => summary);
    await addBuild(tx, { deckId, others }, newBuild);
  }
}

/** `DeckBuildStore.rewriteMain`, for a deck the caller found to be the player's. */
export const rewriteMainRows = <Refusal>(
  client: PrismaClient,
  build: PlayerBuild,
  request: MainRewriteRequest<Refusal>
): Promise<MainRewriteResult<Refusal>> =>
  client.$transaction(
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
      await store(tx, held, answer);
      const [now] = await readWhole(tx, userId, [deckId]);
      return {
        kind: "rewritten",
        snapshotId,
        listsFingerprint: listsFingerprint(now),
      };
    },
    { timeout: TRANSACTION_TIMEOUT_MS }
  );
