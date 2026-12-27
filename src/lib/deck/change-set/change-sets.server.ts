/**
 * The reviewed change sets wired to PostgreSQL, Scryfall and Commander Spellbook.
 *
 * Deck building, composition root for the server. The routes under
 * `src/app/api/decks/[id]/change-sets` import from here and nothing from the adapters.
 *
 * @module deck/change-set/change-sets.server
 */
import "server-only";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import {
  planCompletion,
  type CompletionOrder,
  type CompletionRefusal,
  type CompletionSources,
} from "@/lib/deck/completion-change-set";
import { combosOf } from "@/lib/deck/completion-combo-lookup";
import { ownedPrintings } from "@/lib/deck/owned-printings";
import { logger } from "@/lib/logger";
import { getCardCollection } from "@/lib/scryfall/client";
import { isScryfallCard } from "@/lib/scryfall/guards";
import { platformCardsFromCache } from "@/lib/scryfall/platform-card-reader";
import {
  applyChangeSet,
  newestRevertible,
  revertChangeSet,
  type ApplyResult,
  type RevertibleChangeSet,
  type RevertRequest,
  type RevertResult,
} from "./change-set-use-cases";
import { prismaChangeSetStore } from "./prisma-change-set-store";

const store = prismaChangeSetStore(prisma);

/** A whole completion proposal to apply. */
export interface CompletionApply {
  /** The deck's owner, whose collection is read. */
  readonly userId: string;
  readonly deckId: string;
  readonly expectedVersion: number;
  readonly snapshotName: string;
  /** The rule that made the proposal, as the page had it: a new one may be live since. */
  readonly ruleVersion: number;
  readonly order: CompletionOrder;
}

/**
 * Applies what the player kept of a completion proposal, all of it or nothing (I-76 slice 9).
 *
 * @throws when the database or the collection cannot be read
 */
export function applyCompletion({
  userId,
  deckId,
  expectedVersion,
  snapshotName,
  ruleVersion,
  order,
}: CompletionApply): Promise<ApplyResult<CompletionRefusal>> {
  return applyChangeSet<CompletionRefusal>(
    {
      deckId,
      kind: "completion",
      reviewedVersion: expectedVersion,
      ruleVersion,
      inputsHash: hashOf(order),
      snapshotName,
      plan: (deck) => planCompletion(deck, order, sourcesOf(userId)),
    },
    store
  );
}

/** The same order gives the same hash, whatever the order of its lines. */
function hashOf({ cards, basics }: CompletionOrder): string {
  const lines = [
    ...cards,
    ...basics.map(({ name, count }) => `${count} ${name}`),
  ];
  return createHash("sha256")
    .update(JSON.stringify(lines.toSorted()))
    .digest("hex");
}

const sourcesOf = (userId: string): CompletionSources => ({
  ownedPrintings: (ids) => ownedPrintings(userId, ids),
  cardsById: async (ids) => {
    if (ids.length === 0) return [];
    const read = await platformCardsFromCache.read(ids);
    return read.kind === "blocked" ? [] : read.cards.filter(isScryfallCard);
  },
  basicsByName: async (names) => {
    if (names.length === 0) return [];
    try {
      const { data } = await getCardCollection(names.map((name) => ({ name })));
      return data.filter(isScryfallCard);
    } catch (error) {
      logger.error("Basic lands not read", "applyCompletion", error);
      return [];
    }
  },
  combosOf,
});

/** Takes one change set of a deck back. @throws when the database fails */
export const revertDeckChangeSet = (
  request: RevertRequest
): Promise<RevertResult> => revertChangeSet(request, store);

/** The deck's newest change set that can be taken back, or null. @throws when the database fails */
export const newestDeckChangeSet = (
  deckId: string
): Promise<RevertibleChangeSet | null> => newestRevertible(deckId, store);
