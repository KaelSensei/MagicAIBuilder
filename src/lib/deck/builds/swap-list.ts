/**
 * The swap list: what to take out and put in to turn one list of a deck into another, as text and
 * as CSV (I-55 3.7).
 *
 * Deck interchange, pure. The text and the CSV are in English whatever the page's language, like
 * the site's other exports; `swap-list-parse.ts` reads the text back. A line names no printing, so
 * a card that only changes printing is in the CSV alone.
 *
 * @module deck/builds/swap-list
 */
import { csvText } from "@/lib/csv";
import {
  LIST_PLACES,
  type DifferenceKind,
  type DifferenceRow,
  type ListDifference,
  type ListPlace,
} from "./build-difference";
import type { BuildCard } from "./build-rows";

/** The place names of the text: `decklist-headings.ts` reads each of them as a heading. */
const PLACE_HEADINGS: Readonly<Record<ListPlace, string>> = {
  main: "Deck",
  commander: "Commander",
  partner: "Partner",
  companion: "Companion",
  sideboard: "Sideboard",
  maybeboard: "Considering",
};

const CSV_PLACES = { ...PLACE_HEADINGS, main: "Main deck" };

const CSV_CHANGES: Readonly<Record<DifferenceKind, string>> = {
  out: "Out",
  in: "In",
  move: "Moved",
  quantity: "Quantity",
  printing: "Printing",
};

/** One thing to do with the copies of a card. */
export interface Swap extends Pick<DifferenceRow, "name" | "quantity"> {
  readonly verb: "OUT" | "MOVE" | "IN";
  /** Where the copies are; for a card that comes in, where they go. */
  readonly place: ListPlace;
  /** Where the copies go, for a move. */
  readonly to: ListPlace | null;
  /** The card, in the printing of the list it goes to. */
  readonly card: BuildCard | null;
}

const VERBS = ["OUT", "MOVE", "IN"] as const satisfies readonly Swap["verb"][];

/** @returns what a difference asks to do; nothing for another printing alone */
export function swapOf(row: DifferenceRow): readonly Swap[] {
  const { kind, name, quantity, from, to, before, after } = row;
  const card = after ?? before;
  const swap = (verb: Swap["verb"], place: ListPlace | null) =>
    place
      ? [{ verb, name, quantity, place, to: verb === "MOVE" ? to : null, card }]
      : [];
  switch (kind) {
    case "out":
      return swap("OUT", from);
    case "in":
      return swap("IN", to);
    case "move":
      return swap("MOVE", from);
    case "quantity":
      return swap(
        (after?.quantity ?? 0) < (before?.quantity ?? 0) ? "OUT" : "IN",
        from
      );
    case "printing":
      return [];
    default: {
      const unknown: never = kind;
      return unknown;
    }
  }
}

const lineOf = ({ verb, quantity, name, to }: Swap): string =>
  `${verb} ${quantity} ${name}${to ? ` > ${PLACE_HEADINGS[to]}` : ""}`;

/**
 * @returns one line per card, `OUT 1 Rhystic Study`: the main deck first, then the other places
 *   under their heading; empty when nothing but printings differs
 */
export function swapListText({ rows }: ListDifference): string {
  const swaps = rows.flatMap(swapOf);
  return LIST_PLACES.flatMap((place) => {
    const here = VERBS.flatMap((verb) =>
      swaps.filter((swap) => swap.place === place && swap.verb === verb)
    ).map(lineOf);
    if (here.length === 0) return [];
    // The spec's own example has bare lines, so the main deck takes no heading.
    const heading = place === "main" ? [] : [PLACE_HEADINGS[place]];
    return [[...heading, ...here].join("\n")];
  }).join("\n\n");
}

const CSV_HEADER =
  "Change,Name,Quantity,From,To,Copies before,Copies after,Scryfall ID before,Scryfall ID after";

/** Without this mark, Excel reads UTF-8 as the computer's own encoding: "Lim-DÃ»l". */
export const BYTE_ORDER_MARK = "\uFEFF";

function goesTo({ kind, to, before, after }: DifferenceRow): ListPlace | null {
  const isFewer = (after?.quantity ?? 0) < (before?.quantity ?? 0);
  return kind === "quantity" && isFewer ? null : to;
}

function comesFrom(row: DifferenceRow): ListPlace | null {
  return row.kind === "quantity" && goesTo(row) !== null ? null : row.from;
}

/** @returns one row per difference, each command-zone card among them */
export function swapListCsv({ rows }: ListDifference): string {
  const place = (at: ListPlace | null) => csvText(at ? CSV_PLACES[at] : "");
  const lines = rows.map((row) =>
    [
      csvText(CSV_CHANGES[row.kind]),
      csvText(row.name),
      row.quantity,
      place(comesFrom(row)),
      place(goesTo(row)),
      row.before?.quantity ?? "",
      row.after?.quantity ?? "",
      csvText(row.before?.scryfallId ?? ""),
      csvText(row.after?.scryfallId ?? ""),
    ].join(",")
  );
  return BYTE_ORDER_MARK + [CSV_HEADER, ...lines].join("\n");
}
