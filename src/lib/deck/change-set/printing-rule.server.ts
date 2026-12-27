/**
 * The player's printing rule on one deck, wired to PostgreSQL and Scryfall (I-57 slice 9).
 *
 * Deck building, composition root for the server. The routes under
 * `src/app/api/decks/[id]/printings` import from here and nothing from the adapters. Taking the
 * change back is `revertDeckChangeSet` in `change-sets.server.ts`, as for any change set.
 *
 * @module deck/change-set/printing-rule.server
 */
import "server-only";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import type { StoredDeckCard } from "@/lib/deck/deck-repository-port";
import {
  planPrintingRule,
  type PrintingRuleRefusal,
} from "@/lib/deck/printing-change-set";
import {
  answerOfReview,
  inReadingOrder,
  reviewPrintings,
  type PrintingChange,
} from "@/lib/deck/printing-review";
import type {
  PrintingOrderLine,
  PrintingReviewAnswer,
} from "@/lib/deck/printing-review-answer";
import { printingDecisions } from "@/lib/printing/printings-for-player";
import { isScryfallCard } from "@/lib/scryfall/guards";
import { platformCardsFromCache } from "@/lib/scryfall/platform-card-reader";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { applyChangeSet, type ApplyResult } from "./change-set-use-cases";
import { prismaChangeSetStore } from "./prisma-change-set-store";

/** The version of the review's rules, kept with each change set. */
const PRINTING_REVIEW_VERSION = 1;

/**
 * Most different cards one review looks at: three times a Commander deck, for a deck with a long
 * Considering list. The rest of the deck is said to be left out.
 */
const MAX_REVIEWED_NAMES = 300;

const store = prismaChangeSetStore(prisma);

/** The deck's card names, each once, the deck itself before its other zones. */
const namesToReview = (cards: readonly StoredDeckCard[]) =>
  [...new Set(inReadingOrder(cards).map(({ name }) => name))].slice(
    0,
    MAX_REVIEWED_NAMES
  );

/** The printings the changed rows hold now, by id: nothing for one Scryfall did not describe. */
async function printingsHeld(
  changes: readonly PrintingChange[]
): Promise<ReadonlyMap<string, ScryfallCard>> {
  const ids = [...new Set(changes.map(({ row }) => row.scryfallId))];
  if (ids.length === 0) return new Map();
  const read = await platformCardsFromCache.read(ids);
  if (read.kind === "blocked") return new Map();
  return new Map(
    read.cards.filter(isScryfallCard).map((card) => [card.id, card])
  );
}

/**
 * What the player's saved rule would change in a deck, every zone included. It writes nothing.
 *
 * @returns null when the deck is gone
 * @throws when the database fails
 */
export async function reviewDeckPrintings(
  userId: string,
  deckId: string
): Promise<PrintingReviewAnswer | null> {
  const deck = await store.readDeck(deckId);
  if (deck === null) return null;
  const decisions = await printingDecisions(userId, namesToReview(deck.cards));
  if (decisions === null) return { kind: "noRule" };
  const review = reviewPrintings(deck.cards, decisions);
  return {
    kind: "ready",
    deckVersion: deck.version,
    ...answerOfReview(review, await printingsHeld(review.changes)),
  };
}

/** The checked lines of a review, to apply. */
export interface PrintingRuleApply {
  /** The deck's owner, whose rule and collection are read. */
  readonly userId: string;
  readonly deckId: string;
  readonly expectedVersion: number;
  readonly snapshotName: string;
  readonly lines: readonly PrintingOrderLine[];
}

/**
 * Gives each named row the printing the rule chose, all of them or none (requirement 4.3).
 *
 * @throws when the database fails
 */
export function applyPrintingRule({
  userId,
  deckId,
  expectedVersion,
  snapshotName,
  lines,
}: PrintingRuleApply): Promise<ApplyResult<PrintingRuleRefusal>> {
  return applyChangeSet<PrintingRuleRefusal>(
    {
      deckId,
      kind: "printingRule",
      reviewedVersion: expectedVersion,
      ruleVersion: PRINTING_REVIEW_VERSION,
      inputsHash: hashOf(lines),
      snapshotName,
      plan: (deck) =>
        planPrintingRule(deck, lines, (names) =>
          printingDecisions(userId, names)
        ),
    },
    store
  );
}

/** The same lines give the same hash, in any order. */
const hashOf = (lines: readonly PrintingOrderLine[]): string =>
  createHash("sha256")
    .update(
      JSON.stringify(
        lines
          .map(({ cardId, scryfallId }) => `${cardId} ${scryfallId}`)
          .toSorted()
      )
    )
    .digest("hex");
