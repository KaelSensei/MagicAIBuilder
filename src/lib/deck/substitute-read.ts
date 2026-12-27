/**
 * Proposes owned cards for the place of one card of a stored deck (I-76 slice 10).
 *
 * Deck building, server. It reads the deck and the collection as a completion does
 * (`completion-read.ts`) and writes nothing about the deck (1.3). Not responsible for the session or
 * the ownership of the deck: the route checks both first.
 *
 * @module deck/substitute-read
 */
import "server-only";
import { oracleNameKey } from "@/lib/collection/owned-oracle-names";
import type { OwnedPoolCard } from "@/lib/collection/owned-pool";
import type { ScryfallBlocked } from "@/lib/scryfall/card-platform-lookup";
import { combosOf } from "./completion-combo-lookup";
import {
  readCommanderDeck,
  readPool,
  type CommanderDeckRead,
} from "./completion-read";
import {
  proposeSubstitutes,
  SUBSTITUTE_RULE_VERSION,
  type Substitute,
} from "./propose-substitute";
import type {
  SubstituteAnswer,
  SubstituteAnswerCard,
} from "./substitute-answer";
import type { DeckCard } from "./types";

/** How a proposal ended. `noSuchCard`: the row is not a card of the main deck, or no longer. */
export type SubstituteRead =
  | { readonly kind: "answered"; readonly answer: SubstituteAnswer }
  | Exclude<CommanderDeckRead, { readonly kind: "read" }>
  | { readonly kind: "noSuchCard" }
  | ScryfallBlocked;

/** The card to replace, in a deck of the player. */
export interface SubstituteQuestion {
  /** The deck's owner, whose collection is read. */
  readonly userId: string;
  readonly deckId: string;
  /** The deck row's id. */
  readonly cardId: string;
}

/** @throws When the database cannot be read */
export async function readSubstitutes({
  userId,
  deckId,
  cardId,
}: SubstituteQuestion): Promise<SubstituteRead> {
  const read = await readCommanderDeck(deckId);
  if (read.kind !== "read") return read;
  const { deck, version } = read;
  // The command zone and the companion are not among the deck's own cards.
  const missing = deck.cards.find(({ id }) => id === cardId);
  if (missing?.zone !== "main") return { kind: "noSuchCard" };

  const pool = await readPool(userId, deck);
  if ("kind" in pool) return pool;
  const { owned, candidates } = pool;
  if (isOwned(missing, owned))
    return { kind: "answered", answer: { kind: "owned" } };

  const { proposal, combos } = await proposeSubstitutes(
    { deck, missing, pool: candidates },
    combosOf
  );
  return {
    kind: "answered",
    answer: {
      kind: "proposed",
      deckVersion: version,
      ruleVersion: SUBSTITUTE_RULE_VERSION,
      bracket: deck.targetBracket,
      missing: { manaValue: missing.cmc, jobs: proposal.jobs },
      substitutes: proposal.substitutes.map(answerCardOf),
      combos,
      drops: proposal.drops,
      ownedCards: owned.length,
      ownedCardsRead: candidates.length,
    },
  };
}

/** Whether the player owns every copy the row asks for, in any printing (2.3). */
function isOwned(row: DeckCard, owned: readonly OwnedPoolCard[]): boolean {
  const key = oracleNameKey(row.name);
  const copies = owned.find(({ cardKey }) => cardKey === key)?.owned ?? 0;
  return copies >= row.quantity;
}

const answerCardOf = ({
  card,
  availability,
  sharedJobs,
}: Substitute): SubstituteAnswerCard => ({
  scryfallId: card.id,
  name: card.name,
  typeLine: card.type_line,
  manaValue: card.cmc,
  availability,
  sharedJobs,
});
