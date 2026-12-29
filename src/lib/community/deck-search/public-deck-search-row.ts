/**
 * The row deck search keeps for one deck, or that it keeps none.
 *
 * Community context, I-75 slice 1 (`docs/product/specs/i75-finding-public-decks.md`,
 * requirements 6 and 8.5). Pure. Everything `PublicDeckSearch` stores but `listedAt` is computed
 * here, from columns the public deck page or a fork already reads (requirement 6.4): never the
 * owner's budget, bracket override, tags, folder or card notes. What "public" means comes from
 * `moderation/public-content.ts`.
 * Not responsible for: reading the deck or writing the row (`sync-public-deck-search.ts`).
 *
 * @module community/deck-search/public-deck-search-row
 */
import { commanderToSlug } from "@/lib/community/commander-slug";
import { isHidden } from "@/lib/community/moderation/public-content";
import {
  commandSlotOf,
  rowFillsCommandSlot,
  type CommandSlot,
} from "@/lib/deck/bulk-edit-command-zone";
import { groupPrice } from "@/lib/deck/price-breakdown";
import { countStoredCardCopies } from "@/lib/deck/stored-card-count";
import { FIVE_COLORS } from "@/lib/mana/colors";
import { normalizeImportedName } from "@/lib/scryfall/name-index";
import { compareCodeUnits } from "@/lib/text/code-unit-order";
import { withCurrentCommanderStatus } from "@/modules/format-rules";

/** The largest value of a PostgreSQL `INTEGER`, which holds the price in cents. */
const MAX_PRICE_CENTS = 2_147_483_647;

/** The columns of a card row the projection reads; the owner's notes are not among them. */
export interface CardForSearch {
  readonly name: string;
  readonly colorIdentity: readonly string[];
  readonly price: number | null;
  readonly quantity: number;
  readonly category: string;
  readonly zone: string;
  readonly isCommander: boolean;
  readonly isPartner: boolean;
  readonly isGameChanger: boolean;
  readonly isBanned: boolean;
}

/** The columns of a deck the projection reads. */
export interface DeckForSearch {
  readonly id: string;
  readonly name: string;
  readonly format: string;
  readonly description: string | null;
  readonly targetBracket: number;
  readonly isPublic: boolean;
  readonly listedInSearch: boolean;
  readonly moderationState: string;
  readonly seekingFeedback: boolean;
  readonly isAIGenerated: boolean;
  readonly forkedFromDeckId: string | null;
  readonly commanderName: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly owner: {
    readonly id: string;
    readonly moderationState: string;
  } | null;
  readonly cards: readonly CardForSearch[];
}

/** What `PublicDeckSearch` says of a deck, without the date the deck entered search. */
export interface PublicDeckSearchRow {
  readonly deckId: string;
  readonly ownerId: string;
  readonly name: string;
  /** Null for a deck with no commander. */
  readonly commanderSlug: string | null;
  /** The slug of the second commander (CR 702.124a), not of the pair. */
  readonly pairSlug: string | null;
  /**
   * The commanders' colour identity (CR 903.4), one bit a colour in WUBRG order, white the lowest.
   * 0 is colourless; null is unknown, for a deck with no commander.
   */
  readonly colorIdentity: number | null;
  /** The cards of the deck as every deck list counts them (`countStoredCardCopies`). */
  readonly cardCount: number;
  /** The names in the main deck and the command zone, once each, as `normalizeImportedName` keys them. */
  readonly cardNames: readonly string[];
  /** The stored prices of the same cards, in US cents; null when one of them has none. */
  readonly priceUsdCents: number | null;
  /** The author's target bracket, never the private `manualBracket` (requirement 3.3). */
  readonly declaredBracket: number;
  readonly hasPrimer: boolean;
  readonly seekingFeedback: boolean;
  readonly isAiGenerated: boolean;
  readonly isFork: boolean;
  readonly hasBanned: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/**
 * The search row of a deck.
 *
 * @param deck - the deck as stored now, with every card row
 * @returns null when search may not list the deck: private, kept out by its author, hidden by a
 *   moderator, or of an author who is gone or whose profile a moderator hid (requirement 6.1)
 */
export function publicDeckSearchRow(
  deck: DeckForSearch
): PublicDeckSearchRow | null {
  const { owner } = deck;
  if (owner === null || isHidden(owner) || !isListable(deck)) return null;
  const { cards } = withCurrentCommanderStatus<CardForSearch, DeckForSearch>(
    deck
  );
  const commander = leaderOf(cards, "commander");
  const partner = leaderOf(cards, "partner");
  const leaders = [commander, partner].filter((card) => card !== undefined);
  const counted = [
    // A command slot holds one card, whatever its row claims (`countStoredCardCopies`).
    ...leaders.map((card) => ({ ...card, quantity: 1 })),
    ...cards.filter((c) => c.zone === "main" && commandSlotOf(c) === null),
  ];
  return {
    deckId: deck.id,
    ownerId: owner.id,
    name: deck.name,
    commanderSlug: slugOf(commander?.name ?? deck.commanderName),
    pairSlug: slugOf(partner?.name),
    colorIdentity: leaders.length === 0 ? null : colorMaskOf(leaders),
    cardCount: countStoredCardCopies(cards),
    cardNames: distinctNamesOf(counted),
    priceUsdCents: priceInCents(counted),
    declaredBracket: deck.targetBracket,
    hasPrimer: (deck.description ?? "").trim() !== "",
    seekingFeedback: deck.seekingFeedback,
    isAiGenerated: deck.isAIGenerated,
    isFork: deck.forkedFromDeckId !== null,
    hasBanned: counted.some(({ isBanned }) => isBanned),
    createdAt: deck.createdAt,
    updatedAt: deck.updatedAt,
  };
}

function isListable(deck: DeckForSearch): boolean {
  return deck.isPublic && deck.listedInSearch && !isHidden(deck);
}

function leaderOf(cards: readonly CardForSearch[], slot: CommandSlot) {
  return cards.find((card) => rowFillsCommandSlot(card, slot));
}

/** Null for no name, and for one with no ASCII letter or digit, which no page can name. */
function slugOf(name: string | null | undefined): string | null {
  return commanderToSlug(name ?? "") || null;
}

function colorMaskOf(cards: readonly CardForSearch[]): number {
  const colors = new Set(cards.flatMap(({ colorIdentity }) => colorIdentity));
  return FIVE_COLORS.reduce(
    (mask, color, bit) => (colors.has(color) ? mask + 2 ** bit : mask),
    0
  );
}

/** Sorted, so the same deck always gives the same row. */
function distinctNamesOf(cards: readonly CardForSearch[]): readonly string[] {
  const names = new Set(cards.map(({ name }) => normalizeImportedName(name)));
  return [...names].sort(compareCodeUnits);
}

function priceInCents(cards: readonly CardForSearch[]): number | null {
  const price = groupPrice(cards);
  if (price.kind !== "priced") return null;
  return Math.min(Math.round(price.subtotal * 100), MAX_PRICE_CENTS);
}
