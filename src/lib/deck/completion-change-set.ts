/**
 * The rows a whole completion proposal writes, planned on the server from the ids and counts the
 * page sent (I-76 slice 9, requirements 4.3, 8.1 and 8.3).
 *
 * Deck building, application, on injected sources. The page's card data and prices are never
 * trusted: every row is built from Scryfall's. Everything a proposal obeys is checked again, because
 * the collection, the rules or the player's swaps may have moved since. One card that no longer
 * fits refuses the whole proposal, so the player never gets a part they did not review.
 *
 * Not responsible for: writing (`change-set/change-set-use-cases.ts`) or the deck's version, which
 * makes the deck read here the one the rows are written on.
 *
 * @module deck/completion-change-set
 */
import {
  printingSourceOf,
  type PrintingSource,
} from "@/lib/printing/printing-source";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { addCardSchema } from "@/lib/validation/card";
import type { BasicLandCount } from "./basic-land-split";
import type { ChangeSetEdit } from "./change-set/change-set";
import type { ReviewedDeck } from "./change-set/change-set-store";
import type { PlannedEdit } from "./change-set/change-set-use-cases";
import { comboPiecesAmong, type CombosOfList } from "./completion-combo-guard";
import { misfitsAmong } from "./completion-fit";
import type { NewDeckCard } from "./deck-repository-port";
import { countDeckCards, deckSizeRuleInFormat } from "./deck-size";
import { heldBasicRows } from "./held-basics";
import { currentDeckOf } from "./player-stats-rows";
import { inPrinting, makeDeckCard } from "./store-card-faces";
import { addCardPayload } from "./store-factories";
import type { Deck, PrintingColumns } from "./types";

/** What the player kept of a proposal: printings of cards, one copy each, and basic lands. */
export interface CompletionOrder {
  readonly cards: readonly string[];
  /** Each at least once, and each name once. */
  readonly basics: readonly BasicLandCount[];
}

/** Where the plan reads what it must not take from the page. */
export interface CompletionSources {
  /** Which of these printings the deck's owner owns. */
  readonly ownedPrintings: (
    ids: readonly string[]
  ) => Promise<ReadonlySet<string>>;
  /** The card data of printings; an unknown one, or one Scryfall gave no answer for, is absent. */
  readonly cardsById: (
    ids: readonly string[]
  ) => Promise<readonly ScryfallCard[]>;
  /** The card data of basic lands, absent as for `cardsById`. */
  readonly basicsByName: (
    names: readonly string[]
  ) => Promise<readonly ScryfallCard[]>;
  /**
   * The printings the player's saved rule gives to cards nobody chose a printing for; none when they
   * saved no rule. It never throws: a card without an answer keeps the printing its name found.
   */
  readonly printingsByRule: (
    names: readonly string[]
  ) => Promise<ReadonlyMap<string, PrintingColumns>>;
  readonly combosOf: CombosOfList;
}

/**
 * Why nothing may be written. `items` are the printings and basic land names concerned.
 *
 * - `refused`: a card is no longer owned or no longer fits, or, with no item named, the whole does
 *   not fit: too many cards, or a deck a completion does not serve (2.1).
 * - `noData`: Scryfall gave no data to judge them with; it may be tried again.
 */
export interface CompletionRefusal {
  readonly kind: "refused" | "noData";
  readonly items: readonly string[];
}

export const refused = (items: readonly string[] = []): CompletionRefusal => ({
  kind: "refused",
  items,
});

/**
 * @param stored - the deck at the version the player reviewed
 * @param order - what the player kept
 * @returns the rows, a basic the main deck holds growing in its row; or why there are none
 * @throws when a source fails
 */
export async function planCompletion(
  stored: ReviewedDeck,
  order: CompletionOrder,
  sources: CompletionSources
): Promise<PlannedEdit<CompletionRefusal>> {
  const deck = commanderDeckOf(stored);
  if (deck === null) return refused();
  if (!hasRoomFor(order, deck)) return refused();

  const owned = await sources.ownedPrintings(order.cards);
  const notOwned = order.cards.filter((id) => !owned.has(id));
  if (notOwned.length > 0) return refused(notOwned);

  const read = await readCards(order, sources);
  if ("kind" in read) return read;

  const { cards, basics } = read;
  const all = [...cards, ...basics.map(({ card }) => card)];
  const misfits = new Set(misfitsAmong(all, deck));
  if (misfits.size > 0) {
    return refused([
      ...cards.filter((card) => misfits.has(card)).map(({ id }) => id),
      ...basics.filter(({ card }) => misfits.has(card)).map(({ name }) => name),
    ]);
  }
  // A lookup that fails now changes nothing: the page said what the proposal's own lookup found,
  // and the deck is still the one it was made for.
  const pieces = await comboPiecesAmong(
    deck,
    cards.map((card) => ({ card })),
    sources.combosOf
  );
  if (pieces !== null && pieces.length > 0) {
    return refused(
      cards.filter(({ name }) => pieces.includes(name)).map(({ id }) => id)
    );
  }
  const held = new Map(
    heldBasicRows(deck.cards, basics).map((row) => [row.name, row])
  );
  const newBasics = basics.flatMap(({ name }) => (held.has(name) ? [] : name));
  const ruled =
    newBasics.length > 0
      ? await sources.printingsByRule(newBasics)
      : new Map<string, PrintingColumns>();
  return { kind: "ready", edit: editOf(read, held, ruled) };
}

/** The deck as the builder holds it; null for one a completion does not serve (2.1). */
export function commanderDeckOf(stored: ReviewedDeck): Deck | null {
  const deck = currentDeckOf(
    stored,
    stored.cards.map((row) => ({
      ...row,
      printingSource: printingSourceOf(row.printingSource),
    }))
  );
  return deck?.format === "commander" && deck.commander !== null ? deck : null;
}

/** CR 903.5a: a Commander deck holds exactly 100 cards, unless its commander lifts the maximum. */
function hasRoomFor({ cards, basics }: CompletionOrder, deck: Deck): boolean {
  const { maximum } = deckSizeRuleInFormat(deck);
  const lands = basics.reduce((copies, { count }) => copies + count, 0);
  return (
    maximum === null || countDeckCards(deck) + cards.length + lands <= maximum
  );
}

/** An order with its card data. */
interface ReadOrder {
  readonly cards: readonly ScryfallCard[];
  readonly basics: readonly (BasicLandCount & {
    readonly card: ScryfallCard;
  })[];
}

/** Every card of the order, or those Scryfall gave no data for: never only a part. */
async function readCards(
  order: CompletionOrder,
  { cardsById, basicsByName }: CompletionSources
): Promise<ReadOrder | CompletionRefusal> {
  const byId = new Map(
    (await cardsById(order.cards)).map((card) => [card.id, card])
  );
  const names = order.basics.map(({ name }) => name);
  const byName = new Map(
    (await basicsByName(names)).map((card) => [card.name, card])
  );
  const missing = [
    ...order.cards.filter((id) => !byId.has(id)),
    ...names.filter((name) => !byName.has(name)),
  ];
  if (missing.length > 0) return { kind: "noData", items: missing };
  return {
    cards: order.cards.flatMap((id) => byId.get(id) ?? []),
    basics: order.basics.flatMap((basic) => {
      const card = byName.get(basic.name);
      return card === undefined ? [] : [{ ...basic, card }];
    }),
  };
}

function editOf(
  { cards, basics }: ReadOrder,
  held: ReadonlyMap<string, ReturnType<typeof heldBasicRows>[number]>,
  ruled: ReadonlyMap<string, PrintingColumns>
): ChangeSetEdit {
  return {
    removeCardIds: [],
    quantityChanges: basics.flatMap(({ name, count }) => {
      const row = held.get(name);
      return row === undefined
        ? []
        : [{ cardId: row.cardId, quantity: row.quantity + count }];
    }),
    addCards: [
      ...cards.map((card) => newRow(card, 1, "owned")),
      ...basics
        .filter(({ name }) => !held.has(name))
        .map(({ name, card, count }) =>
          newRow(card, count, ruled.get(name) ?? "legacy")
        ),
    ],
  };
}

/**
 * The row the editor would send for the card, through the same checks as the cards routes. A proposed
 * card is a printing the player owns, which their rule never replaces (I-57 requirement 2.1). A basic
 * land is found by its name: it takes the printing the player's rule gives, else has no reason.
 */
export const newRow = (
  card: ScryfallCard,
  quantity: number,
  printing: Extract<PrintingSource, "owned" | "legacy"> | PrintingColumns
): NewDeckCard => {
  const row = { ...makeDeckCard(card), quantity };
  return addCardSchema.parse(
    addCardPayload(
      typeof printing === "object"
        ? inPrinting(row, printing)
        : { ...row, printingSource: printing }
    )
  );
};
