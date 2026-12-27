/**
 * The rows a swap writes, planned on the server from the row and the printing the page named (I-76
 * slice 10, requirement 9.3): the replaced card goes to Considering and its substitute takes its
 * place.
 *
 * Deck building, application, on the sources of a completion (`completion-change-set.ts`). Everything
 * a proposal obeys is checked again on the server's own card data, the shared job included.
 *
 * Not responsible for: writing (`change-set/change-set-use-cases.ts`), choosing the substitutes
 * (`propose-substitute.ts`) or the deck's version.
 *
 * @module deck/substitute-change-set
 */
import { oracleNameKey } from "@/lib/collection/owned-oracle-names";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { ChangeSetEdit } from "./change-set/change-set";
import type { ReviewedDeck } from "./change-set/change-set-store";
import type { PlannedEdit } from "./change-set/change-set-use-cases";
import {
  commanderDeckOf,
  newRow,
  refused,
  type CompletionRefusal,
  type CompletionSources,
} from "./completion-change-set";
import { comboPiecesAmong } from "./completion-combo-guard";
import { misfitsAmong } from "./completion-fit";
import { worksIn } from "./cost-reducer-colours";
import type { NewDeckCard, StoredDeckCard } from "./deck-repository-port";
import { jobsInDeck, withoutOneCopy } from "./propose-substitute";
import { slotRolesOf } from "./slot-roles";
import type { Deck, DeckCard } from "./types";

/** One swap, as the player asked for it. */
export interface SubstituteOrder {
  /** The row to replace, in the main deck. */
  readonly cardId: string;
  /** The owned printing that takes its place. */
  readonly scryfallId: string;
}

/**
 * The part of a completion's sources a swap reads: it adds no basic land, and the owned printing the
 * player accepted is never replaced by their printing rule (I-57 requirement 2.1).
 */
export type SubstituteSources = Omit<
  CompletionSources,
  "basicsByName" | "printingsByRule"
>;

/**
 * @param stored - the deck at the version the player reviewed
 * @returns the rows, or why there are none; `items` names the substitute's printing
 * @throws when a source fails
 */
export async function planSubstitute(
  stored: ReviewedDeck,
  { cardId, scryfallId }: SubstituteOrder,
  { ownedPrintings, cardsById, combosOf }: SubstituteSources
): Promise<PlannedEdit<CompletionRefusal>> {
  const deck = commanderDeckOf(stored);
  // The command zone and the companion are not among the deck's own cards.
  const replaced = deck?.cards.find(({ id }) => id === cardId);
  const row = stored.cards.find(({ id }) => id === cardId);
  if (deck === null || row === undefined || replaced?.zone !== "main")
    return refused();

  const owned = await ownedPrintings([scryfallId]);
  if (!owned.has(scryfallId)) return refused([scryfallId]);
  const card = (await cardsById([scryfallId])).find(
    ({ id }) => id === scryfallId
  );
  if (card === undefined) return { kind: "noData", items: [scryfallId] };

  const room = withoutOneCopy(deck, cardId);
  if (
    !doesTheSameJob(card, replaced, deck) ||
    misfitsAmong([card], room).length > 0
  )
    return refused([scryfallId]);
  // A lookup that fails now changes nothing: the proposal said what its own lookup found.
  const pieces = await comboPiecesAmong(room, [{ card }], combosOf);
  return pieces !== null && pieces.length > 0
    ? refused([scryfallId])
    : { kind: "ready", edit: swapOf(row, card, stored.cards) };
}

/** Whether another card shares a job with the replaced one, as the proposal reads both. */
function doesTheSameJob(
  card: ScryfallCard,
  replaced: DeckCard,
  deck: Deck
): boolean {
  const jobs = new Set(jobsInDeck(replaced, deck).map(({ role }) => role));
  return (
    oracleNameKey(card.name) !== oracleNameKey(replaced.name) &&
    slotRolesOf(card).some(
      (match) => jobs.has(match.role) && worksIn(match, deck)
    )
  );
}

/**
 * One copy out, one copy in. The copy that leaves goes to Considering with its printing and its note,
 * unless the player's shortlist holds the card already and no note would be lost.
 */
function swapOf(
  row: StoredDeckCard,
  card: ScryfallCard,
  rows: readonly StoredDeckCard[]
): ChangeSetEdit {
  const { id: cardId, deckId: _, ...columns } = row;
  const isConsidered = rows.some(
    ({ name, zone }) =>
      zone === "maybeboard" && oracleNameKey(name) === oracleNameKey(row.name)
  );
  const considered: NewDeckCard = {
    ...columns,
    quantity: 1,
    zone: "maybeboard",
  };
  const isLast = row.quantity === 1;
  return {
    removeCardIds: isLast ? [cardId] : [],
    quantityChanges: isLast ? [] : [{ cardId, quantity: row.quantity - 1 }],
    addCards: [
      ...(isConsidered && !row.notes ? [] : [considered]),
      newRow(card, 1, "owned"),
    ],
  };
}
