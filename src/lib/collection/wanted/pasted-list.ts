/**
 * The text a player pastes into their wanted list, read into cards and lines it cannot use
 * (I-56 requirement 1.6).
 *
 * Collection context, pure. The format is the deck text format, read by the deck import's own line
 * reader: a wanted list only has no command zone, so every section's cards are taken alike. Not
 * responsible for whether a card exists (`paste-lookup.ts`).
 *
 * @module collection/wanted/pasted-list
 */
import type { DecklistSection } from "@/lib/deck/decklist-headings";
import { readDecklistLine } from "@/lib/deck/import";
import type { MarkedFinish, SourcePrinting } from "@/lib/deck/line-printing";

/**
 * Most lines of cards one paste may hold: three Scryfall requests of 75 to check them, and one write.
 * A Commander deck has 100 at most; a longer list goes in several times.
 */
export const MAX_PASTED_LINES = 200;

/** Where a line stands in the text, from 1, and the line itself. */
interface PlacedLine {
  readonly line: number;
  readonly text: string;
}

/** A line that names a card. */
export interface PastedCard extends PlacedLine {
  readonly name: string;
  /** As written: not bounded. */
  readonly quantity: number;
  readonly printing?: SourcePrinting;
  readonly finish?: MarkedFinish;
}

/** Why a line adds nothing. */
export type LeftOutReason =
  /** Nothing is left of it once its marks are off. */
  | "noName"
  | "noCopies"
  | "notFound"
  /** The card exists, but not in the printing the line names. */
  | "noSuchPrinting"
  /** Several cards are printed under this name in the player's language. */
  | "sharedName"
  /** The card, or the printing named, exists only in a video game. */
  | "notOnPaper";

/** A line that adds nothing, to be shown with its reason. */
export interface LeftOutLine extends PlacedLine {
  readonly why: LeftOutReason;
}

/** The lines of a paste, headings and comments aside. */
export interface PastedList {
  readonly cards: readonly PastedCard[];
  readonly leftOut: readonly LeftOutLine[];
}

/** What a text came to. */
export type PasteRead =
  | { readonly kind: "read"; readonly list: PastedList }
  /** No line names a card, rightly or not. */
  | { readonly kind: "empty" }
  /** Past {@link MAX_PASTED_LINES}: none of it is read. */
  | { readonly kind: "tooLong"; readonly lines: number };

/** Reads a pasted text. No line is dropped without a word but blank ones, headings and comments. */
export function readPastedList(pasted: string): PasteRead {
  const cards: PastedCard[] = [];
  const leftOut: LeftOutLine[] = [];
  let section: DecklistSection = "main";

  for (const [index, raw] of pasted.split("\n").entries()) {
    const text = raw.trim();
    if (text === "") continue;
    const placed: PlacedLine = { line: index + 1, text };
    const said = readDecklistLine(text, section);
    switch (said.kind) {
      case "heading":
        section = said.section;
        break;
      case "comment":
        break;
      case "unnamed":
        leftOut.push({ ...placed, why: "noName" });
        break;
      case "card": {
        const { name, asked: quantity, printing, finish } = said;
        if (quantity === 0) leftOut.push({ ...placed, why: "noCopies" });
        else {
          cards.push({
            ...placed,
            name,
            quantity,
            ...(printing && { printing }),
            ...(finish && { finish }),
          });
        }
        break;
      }
      default: {
        const unhandled: never = said;
        return unhandled;
      }
    }
  }

  const lines = cards.length + leftOut.length;
  if (lines === 0) return { kind: "empty" };
  if (lines > MAX_PASTED_LINES) return { kind: "tooLong", lines };
  return { kind: "read", list: { cards, leftOut } };
}
