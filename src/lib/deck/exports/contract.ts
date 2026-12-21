/**
 * The export contract every deck export target follows (I-50 requirement 1).
 *
 * Deck interchange. An exporter is a pure function of the deck and its
 * export context: no network, no clock, no randomness, so the same deck and
 * context give byte-identical output (1.5). It returns the content with its
 * file name and MIME type, and one
 * notice for every card the target drops or moves, so nothing is lost
 * silently (1.2), and for every card it writes that its platform or format
 * may refuse (2.3, 3.5). Not responsible for: per-target name rules
 * (`name-rules.ts`), reading the printings' facts (slice 1) or showing the
 * notices (`ExportNotices` in the export dialog).
 *
 * @module deck/exports/contract
 */
import type { Deck } from "@/lib/deck/types";
import type { CardPlatformInfo } from "@/lib/scryfall/card-platform";
import { underscoreFileStem } from "@/lib/text/slug";

/**
 * Every shipped export target, in the order the export dialog lists them.
 * Each value is also the file-name suffix of its `.txt` download, so renaming
 * one renames the player's files; MTGO, Cockatrice, XMage and Tabletop
 * Simulator (`tts`) files are named after the deck alone, and Forge's `.dck` after the deck and `_forge`, apart
 * from XMage's.
 */
export const EXPORT_TARGETS = [
  "moxfield",
  "arena",
  "mtgo",
  "cockatrice",
  "xmage",
  "forge",
  "tts",
  "tabletext",
  "tappedout",
  "archidekt",
  "goldfish",
  "edhrec",
  "plaintext",
] as const;

/** One shipped export target: one of {@link EXPORT_TARGETS}. */
export type ExportTarget = (typeof EXPORT_TARGETS)[number];

/**
 * Where a card sat in the deck before the export: the command zone
 * (commander and partner), the companion slot, or a deck zone outside the
 * main deck. Main-deck cards are never dropped or moved, so they have no
 * source value.
 */
export type ExportSourceZone =
  "commandZone" | "companion" | "sideboard" | "maybeboard";

/**
 * What an export did to a card that does not appear where the deck holds it,
 * or what the player should know about a card it writes.
 *
 * - `cardDropped`: the target's file does not carry the card at all.
 * - `cardMoved`: the card is in the file, in another zone than in the deck.
 * - `notOnPlatform`: the target's platform does not list the card's stored
 *   printing (requirement 2.3). The line stays, under the name alone. The
 *   export context holds facts per printing, so this says nothing of the
 *   card's other printings.
 * - `brawlIllegal`: Scryfall's `legalities.brawl` says the card is not legal
 *   in Brawl (requirement 3.5). The line stays.
 * - `printingMissing`: the file writes the card without a printing, so the
 *   target picks one by the card's name (requirement 1.2, "left without
 *   one"). The line stays.
 * - `imageMissing`: the target shows cards by their pictures, and Scryfall
 *   has none of this printing, or could not be read (requirement 4.7). The
 *   card stays, under a plain back that carries its name.
 *
 * `quantity` is the number of copies concerned, so the exported counts equal
 * the deck's counts minus the dropped quantities (1.2).
 */
export type ExportNotice =
  | {
      readonly kind: "cardDropped";
      readonly cardName: string;
      readonly quantity: number;
      readonly from: ExportSourceZone;
    }
  | {
      readonly kind: "cardMoved";
      readonly cardName: string;
      readonly quantity: number;
      readonly from: "commandZone";
      readonly to: "mainDeck";
    }
  | {
      readonly kind: "notOnPlatform";
      readonly cardName: string;
      readonly quantity: number;
    }
  | {
      readonly kind: "brawlIllegal";
      readonly cardName: string;
      readonly quantity: number;
    }
  | {
      readonly kind: "printingMissing";
      readonly cardName: string;
      readonly quantity: number;
    }
  | {
      readonly kind: "imageMissing";
      readonly cardName: string;
      readonly quantity: number;
    };

/** What one export of a deck gives the player to copy or download. */
export interface ExportResult {
  /** The text to copy or save, exactly as the target reads it. */
  readonly content: string;
  /** The suggested download name, extension included. */
  readonly fileName: string;
  /** The download's MIME type. */
  readonly mimeType: string;
  /**
   * One notice per card dropped, moved or flagged, in the order the target
   * lists them (each exporter says which); empty when none.
   */
  readonly notices: readonly ExportNotice[];
}

/**
 * What an export knows about the deck's cards beyond the deck itself (I-50
 * requirement 2.1): the platform facts of each printing, read on the server
 * from the Scryfall card of the stored `scryfallId` (`GET
 * /api/cards/platform`), and of the tokens, game helpers and meld results
 * those printings bring to the table (4.4, 4.6). The deck does not store
 * them: `DeckCard` has no `layout` column, so a card's layout comes from here
 * and nowhere else, and the same deck exports the same names whatever way its
 * cards reached the store.
 */
export interface ExportContext {
  /** Platform facts by Scryfall id; a printing missing here keeps its stored name. */
  readonly platforms: ReadonlyMap<string, CardPlatformInfo>;
}

/** The context of an export that has no platform facts: every card keeps its stored name. */
export const NO_EXPORT_CONTEXT: ExportContext = { platforms: new Map() };

/**
 * The export context holding `platforms`.
 *
 * @param platforms - platform facts as the route answers them; a repeated
 *   Scryfall id keeps its last facts
 */
export function exportContextOf(
  platforms: readonly CardPlatformInfo[]
): ExportContext {
  return {
    platforms: new Map(platforms.map((info) => [info.scryfallId, info])),
  };
}

/**
 * The platform facts of `card`'s stored printing.
 *
 * @param card - the card exported; only its Scryfall id is read
 * @param context - the export context
 * @returns the facts, or undefined when the card has no Scryfall id or the
 *   context holds nothing for its printing
 */
export function platformFactsOf(
  card: { readonly scryfallId?: string },
  context: ExportContext
): CardPlatformInfo | undefined {
  if (card.scryfallId === undefined) return undefined;
  return context.platforms.get(card.scryfallId);
}

/**
 * What the player chose to add to an export, each off until ticked: the same
 * deck, context and options give the same bytes (requirement 1.5). A target
 * with no place for a choice ignores it; today Cockatrice reads the
 * description and the Considering cards (3.1), the table text the sideboard
 * (3.6 and the Destinations table), and Tabletop Simulator the sideboard and
 * the Considering cards (4.6).
 */
export interface ExportOptions {
  /** Write the deck's description where the file has a place for it: Cockatrice's `comments`. */
  readonly includeDescription: boolean;
  /**
   * Write the Considering cards into the target's own Considering zone, one
   * that never enters a game: Cockatrice's `maybeboard`, or a pile apart from
   * the library on a Tabletop Simulator table. Without it, the
   * target drops them with a `cardDropped` notice (1.3).
   */
  readonly includeConsidering: boolean;
  /**
   * Write the sideboard where a target carries it only when ticked: the
   * table text's `Sideboard` section, or a pile of its own on a Tabletop
   * Simulator table. Without it, that target drops the
   * sideboard with a `cardDropped` notice (1.3).
   */
  readonly includeSideboard: boolean;
}

/** No option ticked: the export the dialog offers until the player adds something. */
export const NO_EXPORT_OPTIONS: ExportOptions = {
  includeDescription: false,
  includeConsidering: false,
  includeSideboard: false,
};

/** What one export reads besides the deck and its target. */
export interface ExportRequest {
  /** The platform facts of the deck's printings. */
  readonly context: ExportContext;
  /** What the player chose to add. */
  readonly options: ExportOptions;
}

/**
 * An export target: a pure function of the deck, its export context and the
 * player's options (1.1, 1.5). A target that has no option leaves the third
 * parameter out.
 */
export type Exporter = (
  deck: Deck,
  context: ExportContext,
  options: ExportOptions
) => ExportResult;

/**
 * The file name and MIME type of a plain-text download,
 * `<deck_stem>_<target>.txt`, as the export dialog has always named them.
 *
 * @param deck - the deck exported; only its name is read
 * @param target - the target, which becomes the file-name suffix
 */
export function textDownload(
  deck: Pick<Deck, "name">,
  target: ExportTarget
): Pick<ExportResult, "fileName" | "mimeType"> {
  return {
    fileName: `${underscoreFileStem(deck.name)}_${target}.txt`,
    mimeType: "text/plain",
  };
}
