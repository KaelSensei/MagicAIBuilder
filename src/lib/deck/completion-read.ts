/**
 * Proposes cards for one stored deck from its owner's collection (I-76 slice 5).
 *
 * Deck building, server. It reads the deck and the collection, gets the card data through the shared
 * card cache, and hands them to `proposeWithoutCombos` with the combo lookup. It writes nothing about the deck (1.3) and
 * reads no other player's collection (1.5). Not responsible for the session or the ownership of the
 * deck: the route checks both first.
 *
 * @module deck/completion-read
 */
import "server-only";
import { oracleNameKey } from "@/lib/collection/owned-oracle-names";
import { ownedPool, type OwnedPoolCard } from "@/lib/collection/owned-pool";
import { prisma } from "@/lib/db/prisma";
import type { ScryfallBlocked } from "@/lib/scryfall/card-platform-lookup";
import { isScryfallCard } from "@/lib/scryfall/guards";
import { platformCardsFromCache } from "@/lib/scryfall/platform-card-reader";
import type { CompletionAnswer } from "./completion-answer";
import { completionAnswerOf } from "./completion-answer-of";
import { proposeWithoutCombos } from "./completion-combo-guard";
import { combosOf } from "./completion-combo-lookup";
import { CARD_COLUMNS, DECK_COLUMNS } from "./player-stats-read";
import { currentDeckOf } from "./player-stats-rows";
import type { CompletionCandidate } from "./propose-completion";
import type { Deck } from "./types";

/**
 * Most owned cards one proposal reads: ten Scryfall requests of 75
 * (https://scryfall.com/docs/api/cards/collection) when none is cached. The collection stores no
 * colour nor type, so the cards that do not fit the deck cannot be set aside before the read; I-67's
 * card catalogue will lift this.
 */
export const MAX_OWNED_CARDS_READ = 750;

/** How a proposal ended. */
export type CompletionRead =
  | { readonly kind: "proposed"; readonly answer: CompletionAnswer }
  | { readonly kind: "notFound" | "notCommander" | "noCommander" }
  | ScryfallBlocked;

/** The part of the pool that was read. */
export interface PoolRead {
  readonly candidates: readonly CompletionCandidate[];
  /** Every card the player owns, read or not. */
  readonly owned: readonly OwnedPoolCard[];
}

/**
 * @param userId - the deck's owner
 * @param deckId - a deck that player owns
 * @returns the proposal, why there is none, or the wait Scryfall asks for
 * @throws When the database cannot be read
 */
export async function readCompletion(
  userId: string,
  deckId: string
): Promise<CompletionRead> {
  const read = await readCommanderDeck(deckId);
  if (read.kind !== "read") return read;
  const pool = await readPool(userId, read.deck);
  return "kind" in pool
    ? pool
    : { kind: "proposed", answer: await answerOf(read, pool) };
}

/** A Commander deck with its commander and its stored version, or why it cannot be completed. */
export type CommanderDeckRead =
  | { readonly kind: "read"; readonly deck: Deck; readonly version: number }
  | { readonly kind: "notFound" | "notCommander" | "noCommander" };

/** @throws When the database cannot be read */
export async function readCommanderDeck(
  deckId: string
): Promise<CommanderDeckRead> {
  const stored = await prisma.deck.findUnique({
    where: { id: deckId },
    // The version is read before the cards: a write in between leaves it behind the cards, so an
    // add that names it is refused rather than made on a deck the player did not review (8.1).
    select: { ...DECK_COLUMNS, version: true, cards: { select: CARD_COLUMNS } },
  });
  if (stored === null) return { kind: "notFound" };
  const { cards, version, ...columns } = stored;
  const deck = currentDeckOf(columns, cards);
  if (deck?.format !== "commander") return { kind: "notCommander" };
  if (deck.commander === null) return { kind: "noCommander" };
  return { kind: "read", deck, version };
}

/**
 * The cards a player owns, with their data, as candidates for one of their decks.
 *
 * @throws When the database cannot be read
 */
export async function readPool(
  userId: string,
  deck: Deck
): Promise<PoolRead | ScryfallBlocked> {
  const collection = await prisma.collectionCard.findMany({
    where: { userId },
    select: { scryfallId: true, name: true, quantity: true },
    orderBy: { id: "asc" },
  });
  const printingOf = new Map(
    collection.map(({ name, scryfallId }) => [oracleNameKey(name), scryfallId])
  );
  const owned = ownedPool({ collection, deck: deck.cards });
  const asked = new Map(
    shortlistFirst(owned)
      .slice(0, MAX_OWNED_CARDS_READ)
      .flatMap(({ cardKey, availability }) => {
        const printing = printingOf.get(cardKey);
        return printing === undefined
          ? []
          : [[printing, availability] as const];
      })
  );
  const read = await platformCardsFromCache.read([...asked.keys()]);
  if (read.kind === "blocked") return read;

  return {
    owned,
    candidates: read.cards.filter(isScryfallCard).flatMap((card) => {
      const availability = asked.get(card.id);
      return availability === undefined ? [] : [{ card, availability }];
    }),
  };
}

/** The deck's own Considering cards, then the rest, so the cap never drops the shortlist. */
function shortlistFirst(
  pool: readonly OwnedPoolCard[]
): readonly OwnedPoolCard[] {
  const isShortlisted = ({ availability }: OwnedPoolCard) =>
    availability === "considering";
  return [
    ...pool.filter(isShortlisted),
    ...pool.filter((card) => !isShortlisted(card)),
  ];
}

async function answerOf(
  { deck, version }: { readonly deck: Deck; readonly version: number },
  { candidates, owned }: PoolRead
): Promise<CompletionAnswer> {
  const checked = await proposeWithoutCombos(
    { deck, bracket: deck.targetBracket, pool: candidates },
    combosOf
  );
  return completionAnswerOf({
    ...checked,
    deck,
    version,
    owned,
    ownedCardsRead: candidates.length,
  });
}
