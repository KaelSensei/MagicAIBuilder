/**
 * Core deck and card types: the deck, its cards, zones and categories, and the card search filters.
 *
 * Context: deck building; most of the app imports this file. It must not import analysis or
 * playtest modules, which import it back: the analysis report types (`DeckStats`, `BracketScore`)
 * live in `analysis-types.ts`, the playtest state in `lib/playtest/engine.ts`.
 *
 * The card categories and the commander pairing types are `as const` tuples: the unions here and
 * the request schemas in `lib/validation` derive from them, so the two cannot drift apart.
 *
 * @module deck/types
 */

import type { DeckFormat } from "./formats";
import type { BracketLevel } from "@/lib/constants/brackets";
import type { PrintingSource } from "@/lib/printing/printing-source";
import type { CardFace } from "@/lib/scryfall/faces";

/**
 * Every category a deck card can be filed under. `DeckCard.category` stores one as a plain
 * string, so renaming a value needs a data migration.
 *
 * - `commander` files the commander (CR 903.3) and, with a partner ability, the second commander
 *   (CR 702.124a); `companion` files the companion (CR 702.139a).
 * - `creature` to `land` are card types (CR 205.2a).
 * - `ramp` to `protection` are deck-building roles the app assigns; no rule defines them.
 * - `other` is what a card write gets when it names no category.
 */
export const CARD_CATEGORIES = [
  "commander",
  "companion",
  "creature",
  "instant",
  "sorcery",
  "artifact",
  "enchantment",
  "planeswalker",
  "land",
  "ramp",
  "draw",
  "removal",
  "boardWipe",
  "winCondition",
  "protection",
  "other",
] as const;

/** A category a deck card is filed under: one of {@link CARD_CATEGORIES}. */
export type CardCategory = (typeof CARD_CATEGORIES)[number];
export type DeckZone = "main" | "sideboard" | "maybeboard";
export type { BracketLevel };

/** Who names the printing of a card: the player, or the list it comes from. */
export type PrintingNamedBy = Extract<PrintingSource, "explicit" | "source">;

/**
 * How a card added to a deck gets its printing (I-57 requirement 2.1). A printing somebody names is
 * recorded on the row as it is.
 *
 * - `explicit`: the player chose this printing in this action, in the printing selector or in the
 *   deck's own text. It is added as chosen, whatever the collection holds.
 * - `source`: the decklist they import names it (I-62 slice 1). It is added as named, too.
 * - `owned-first`: the card was named, searched, dragged or imported by its name alone, so its
 *   printing is incidental. An owned printing of the same name replaces it when the collection holds one.
 * - `player-rule`: the same, then the printing the player's saved rule gives, as soon as the server
 *   answers. Without a saved rule it is `owned-first`.
 * - {@link PrintingColumns}: the printing the rule already gave, for a list asked at once before it
 *   is added.
 */
export type PrintingChoice =
  PrintingNamedBy | "owned-first" | "player-rule" | PrintingColumns;

/**
 * How a card gets its printing when it takes a slot of the command zone.
 *
 * - {@link PrintingNamedBy}, `player-rule` and {@link PrintingColumns}: as in {@link PrintingChoice}.
 * - `as-found`: the rule was asked with the rest of a list and gave nothing, so the card stays in the
 *   printing its name found. A command slot has never taken an owned printing by itself.
 */
export type CommandZonePrinting =
  Exclude<PrintingChoice, "owned-first"> | "as-found";

/** Whether somebody named the printing: it then has a row of its own beside the card's others. */
export function isPrintingNamed(
  choice: PrintingChoice | CommandZonePrinting
): choice is PrintingNamedBy {
  return choice === "explicit" || choice === "source";
}

/**
 * The columns of a deck row that its printing decides: which printing, its
 * grid and art images, its USD and EUR prices, and why the row holds it. A
 * printing swap writes them all in one write, so no total read from the row keeps the
 * previous printing's price (I-57 requirement 6.1), nor the row its reason.
 */
export type PrintingColumns = Readonly<
  Pick<DeckCard, "imageUri" | "artCropUri"> & {
    scryfallId: string;
    price: number | null;
    priceEur: number | null;
    printingSource: PrintingSource;
  }
>;

/**
 * One face of a two-faced card (CR 712.1). The card catalog owns the shape, next to its one
 * mapper (`lib/scryfall/faces.ts`); it is re-exported here because `DeckCard.cardFaces` holds
 * the front face, then the back face.
 */
export type { CardFace };
export interface DeckCard {
  id: string;
  scryfallId?: string;
  name: string;
  manaCost: string;
  cmc: number;
  typeLine: string;
  oracleText: string;
  colorIdentity: string[];
  isGameChanger: boolean;
  isBanned: boolean;
  /** Scryfall's non-foil price of the printing in US dollars; null when it sent none. */
  price: number | null;
  /**
   * The same in euros: Scryfall's own figure, never converted from `price` (I-96). Null when none is
   * stored; absent on a row a browser or a snapshot has kept since before the column.
   */
  priceEur?: number | null;
  imageUri: string;
  artCropUri: string;
  category: CardCategory;
  /** Scryfall power (creatures only). Stored for proxy text-only printing. */
  power?: string | null;
  /** Scryfall toughness (creatures only). Stored for proxy text-only printing. */
  toughness?: string | null;
  quantity: number;
  notes?: string | null;
  zone: DeckZone;
  /** Why the row holds its printing (I-57 requirement 2.4); absent reads as `legacy`. */
  printingSource?: PrintingSource;
  isMaybeboard?: boolean;
  layout?: string;
  cardFaces?: [CardFace, CardFace];
  isFlexibleLand?: boolean;
}
/**
 * Every way a deck can hold its commander: alone, or with a second commander under one partner
 * ability. `Deck.pairingType` stores one as a plain string, so renaming a value needs a data
 * migration. `pairing.ts` decides which value two cards use.
 *
 * - `none`: a single commander (CR 903.3).
 * - `partner`: "Partner" (CR 702.124h).
 * - `partner_with`: "Partner with [name]" (CR 702.124j).
 * - `friends_forever`, `character_select`, `father_son`, `survivors`: the four "partner—[text]"
 *   abilities (CR 702.124i).
 * - `background`: "Choose a Background" (CR 702.124k).
 * - `doctor`: "Doctor's companion" (CR 702.124m).
 */
export const PAIRING_TYPES = [
  "none",
  "partner",
  "partner_with",
  "friends_forever",
  "background",
  "doctor",
  "character_select",
  "father_son",
  "survivors",
] as const;

/** How a deck's second commander is allowed: one of {@link PAIRING_TYPES} (CR 702.124). */
export type CommanderPairingType = (typeof PAIRING_TYPES)[number];

/** A deck's builds as the deck list sums them up (I-55 6.5). */
export interface ListedBuilds {
  /** The main build included. */
  readonly count: number;
  /** The estimates, combos not looked up; null in a format without brackets. */
  readonly brackets: {
    readonly lowest: BracketLevel;
    readonly highest: BracketLevel;
  } | null;
}

export interface Deck {
  id: string;
  name: string;
  folderId?: string | null;
  commander: DeckCard | null;
  partner: DeckCard | null;
  companion: DeckCard | null;
  pairingType: CommanderPairingType;
  cards: DeckCard[];
  /** Derived mirror of cards whose persisted zone is "maybeboard". */
  maybeboard: DeckCard[];
  format: DeckFormat;
  /**
   * Row count, command zone included. The server's `_count` while the deck is
   * the listing stub; the rows held once loaded, kept in step by every edit
   * (`loaded-card-count.ts`). `isDeckStub` compares the two. Rows, not copies:
   * thirty Forests in one row count once.
   */
  cardRowCount: number;
  /**
   * The deck's card count, copies not rows, as the listing (`GET /api/decks`)
   * sums it in the database. Present only on a deck read from the listing, and
   * read only while the deck is a stub: once its rows are held,
   * `deckCardCount` counts them instead.
   */
  cardCopyCount?: number;
  /** The deck's builds, on a deck read from the listing; absent without a build but the main one. */
  builds?: ListedBuilds;
  targetBracket: BracketLevel;
  manualBracket: BracketLevel | null;
  budget: number | null;
  description: string;
  tags: string[];
  shareToken: string | null;
  shareEnabled: boolean;
  isPublic: boolean;
  isAIGenerated: boolean;
  createdAt: Date;
  updatedAt: Date;
  seekingFeedback?: boolean;
  feedbackQuestion?: string | null;
  /**
   * The owner's theme (I-102) as it is stored, unread: `readStoredTheme` in
   * `stored-theme.ts` says what it holds. Absent or `null` for none.
   */
  theme?: unknown;
  /**
   * The deck's optimistic lock (`Deck.version` on the server), as the store
   * last read it: with the whole deck (`GET /api/decks/[id]`, the bulk edit's
   * answer) or with the answer of its last row write. Every versioned write
   * sends it as `expectedVersion` and is refused with 409 when another tab
   * wrote first (`deck-write-queue.ts`). Absent for a guest deck, a listing
   * stub, and after a refused write until the deck is reloaded: a version the
   * store cannot vouch for must not be sent.
   */
  version?: number;
}

/**
 * @deprecated The search filter types belong to the card catalog: import them from
 * `@/lib/scryfall/search-types`. This re-export goes when the card-catalog series closes
 * (master plan CC-14).
 */
export type {
  CmcMode,
  ColorMode,
  InteractionType,
  SearchFilters,
} from "@/lib/scryfall/search-types";
