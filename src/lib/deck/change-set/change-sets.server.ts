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
import {
  planSubstitute,
  type SubstituteOrder,
} from "@/lib/deck/substitute-change-set";
import { logger } from "@/lib/logger";
import {
  printingsForPlayer,
  type PrintingsTarget,
} from "@/lib/printing/printings-for-player";
import { getCardCollection } from "@/lib/scryfall/client";
import { isScryfallCard } from "@/lib/scryfall/guards";
import { platformCardsFromCache } from "@/lib/scryfall/platform-card-reader";
import { compareCodeUnits } from "@/lib/text/code-unit-order";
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

/** What a player reviewed and applies to one of their decks. */
interface ReviewedApply<Order> {
  /** The deck's owner, whose collection is read. */
  readonly userId: string;
  readonly deckId: string;
  readonly expectedVersion: number;
  readonly snapshotName: string;
  /** The rule that made the proposal, as the page had it: a new one may be live since. */
  readonly ruleVersion: number;
  readonly order: Order;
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
}: ReviewedApply<CompletionOrder>): Promise<ApplyResult<CompletionRefusal>> {
  return applyChangeSet<CompletionRefusal>(
    {
      deckId,
      kind: "completion",
      reviewedVersion: expectedVersion,
      ruleVersion,
      inputsHash: hashOf(completionLines(order)),
      snapshotName,
      plan: (deck) =>
        planCompletion(deck, order, sourcesOf({ userId, deckId })),
    },
    store
  );
}

/**
 * Swaps one card of the main deck for an owned one, the card replaced going to Considering
 * (I-76 slice 10).
 *
 * @throws when the database or the collection cannot be read
 */
export function applySubstitute({
  userId,
  deckId,
  expectedVersion,
  snapshotName,
  ruleVersion,
  order,
}: ReviewedApply<SubstituteOrder>): Promise<ApplyResult<CompletionRefusal>> {
  return applyChangeSet<CompletionRefusal>(
    {
      deckId,
      kind: "substitute",
      reviewedVersion: expectedVersion,
      ruleVersion,
      inputsHash: hashOf([order.cardId, order.scryfallId]),
      snapshotName,
      plan: (deck) =>
        planSubstitute(deck, order, sourcesOf({ userId, deckId })),
    },
    store
  );
}

/** The same order gives the same lines, however the page sorted them. */
const completionLines = ({
  cards,
  basics,
}: CompletionOrder): readonly string[] =>
  [...cards, ...basics.map(({ name, count }) => `${count} ${name}`)].toSorted(
    compareCodeUnits
  );

const hashOf = (order: readonly string[]): string =>
  createHash("sha256").update(JSON.stringify(order)).digest("hex");

const sourcesOf = (target: PrintingsTarget): CompletionSources => ({
  ownedPrintings: (ids) => ownedPrintings(target.userId, ids),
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
  printingsByRule: async (names) => {
    try {
      const { printings } = await printingsForPlayer(target, names);
      return new Map(printings.map(({ name, columns }) => [name, columns]));
    } catch (error) {
      logger.error("Printing rule not followed", "applyCompletion", error);
      return new Map();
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
