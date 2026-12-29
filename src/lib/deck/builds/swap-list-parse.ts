/**
 * Reads a swap list back (I-55 3.7): `OUT 1 Rhystic Study`, `IN 1 Mystic Remora`,
 * `MOVE 1 Opt > Sideboard`, under the headings of a decklist.
 *
 * Deck interchange, pure. The part after the verb is a decklist line, read by the decklist parser.
 *
 * @module deck/builds/swap-list-parse
 */
import {
  sectionAfterHeading,
  type DecklistSection,
} from "@/lib/deck/decklist-headings";
import { parseTextDecklist } from "@/lib/deck/import";
import type { SourcePrinting } from "@/lib/deck/line-printing";

/** One line of a swap list. */
export interface SwapLine {
  readonly verb: "out" | "in" | "move";
  readonly quantity: number;
  readonly name: string;
  readonly printing?: SourcePrinting;
  /** Where the copies are; for a card that comes in, where they go. */
  readonly place: DecklistSection;
  /** Where a move takes them; null for the other verbs. */
  readonly to: DecklistSection | null;
  /** The line as pasted, for a message. */
  readonly text: string;
}

/** A swap list, and the lines of it that say no swap. */
export interface SwapList {
  readonly swaps: readonly SwapLine[];
  readonly unreadLines: readonly string[];
}

/** No card name starts with a verb and a number, so a decklist is never taken for a swap list. */
const SWAP_PATTERN = /^(out|in|move)\s+(\d+x?\s.*)$/i;

/** @returns null when no line is a swap: the text is then a decklist */
export function parseSwapList(text: string): SwapList | null {
  const swaps: SwapLine[] = [];
  const unreadLines: string[] = [];
  let place: DecklistSection = "main";
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (line === "") continue;
    const section = sectionAfterHeading(line, place);
    if (section) {
      place = section;
      continue;
    }
    const swap = swapOn(line, place);
    if (swap) swaps.push(swap);
    else unreadLines.push(line);
  }
  return swaps.length > 0 ? { swaps, unreadLines } : null;
}

function swapOn(text: string, place: DecklistSection): SwapLine | null {
  const match = SWAP_PATTERN.exec(text);
  if (!match) return null;
  const word = match[1].toLowerCase();
  const verb = word === "move" || word === "in" ? word : "out";
  // No card name holds " > ", so the last one is the arrow of a move.
  const arrow = verb === "move" ? match[2].lastIndexOf(" > ") : match[2].length;
  if (arrow < 0) return null;
  const to =
    verb === "move"
      ? sectionAfterHeading(match[2].slice(arrow + 3), place)
      : null;
  if (verb === "move" && (to === null || to === place)) return null;
  const [card] = parseTextDecklist(match[2].slice(0, arrow)).cards;
  if (!card) return null;
  const { name, quantity, printing } = card;
  return {
    verb,
    quantity,
    name,
    ...(printing && { printing }),
    place,
    to,
    text,
  };
}
