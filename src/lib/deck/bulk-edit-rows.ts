/**
 * The lines an edited decklist has for one card, settled on the rows the deck holds of it in one
 * zone (I-37 requirements 7.2 and 7.5).
 *
 * Deck building, pure. A line that names a printing gets a row in that printing; a line that names
 * none keeps the printings the deck has. So a row never leaves its printing unless a line asks for
 * another one. Bulk Edit (`bulk-edit.ts`) calls it once per card and zone. Not responsible for
 * finding the printing a line names (`bulk-edit-lookup.ts`).
 *
 * @module deck/bulk-edit-rows
 */
import type { ScryfallCard } from "@/lib/scryfall/types";
import { MAX_QUANTITY } from "./import";
import type { DeckCard } from "./types";

/** A row the deck holds, as the text counts it. */
export interface HeldRow {
  readonly card: DeckCard;
  readonly quantity: number;
  /** Whether the row takes no more copies: a commander's slot holds one (CR 903.3). */
  readonly isFull: boolean;
}

/** Copies a line asks for, in the printing it names or, when it names none, in any. */
export interface WantedCopies {
  readonly quantity: number;
  readonly printing: ScryfallCard | null;
}

/** What becomes of a row. */
export interface SettledRow {
  readonly row: HeldRow;
  /** The copies it ends with; 0 when it leaves the deck. */
  readonly quantity: number;
  /** The printing it changes to, or null when it keeps its own. */
  readonly printing: ScryfallCard | null;
}

/** Every row of a card, settled, and the copies no row takes. */
export interface SettledLines {
  readonly rows: readonly SettledRow[];
  readonly added: readonly WantedCopies[];
}

/** Copies wanted, and the rows that hold them, in the deck's order. */
interface Allotment {
  readonly copies: WantedCopies;
  readonly rows: readonly HeldRow[];
}

/** The id of the printing a row is in; a row saved without one is addressed by it. */
export function printingIdOf(
  card: Pick<DeckCard, "id" | "scryfallId">
): string {
  return card.scryfallId ?? card.id;
}

function copiesIn(held: readonly { readonly quantity: number }[]): number {
  return held.reduce((total, { quantity }) => total + quantity, 0);
}

/** The lines with those of one printing added up on the first of them; the others stay apart. */
function byPrinting(lines: readonly WantedCopies[]): readonly WantedCopies[] {
  const merged = new Map<string | WantedCopies, WantedCopies>();
  for (const line of lines) {
    const key = line.printing?.id ?? line;
    const quantity = (merged.get(key)?.quantity ?? 0) + line.quantity;
    merged.set(key, { ...line, quantity });
  }
  return [...merged.values()];
}

/**
 * Brings rows to the copies wanted of them. Extra copies go on the first row that takes some;
 * fewer copies come off the last rows, so the row listed first is the one that stays.
 */
function settleRows({ copies, rows }: Allotment): SettledLines {
  const { quantity: wanted, printing } = copies;
  const missing = Math.max(0, wanted - copiesIn(rows));
  let surplus = Math.max(0, copiesIn(rows) - wanted);
  const settled = rows.map((row) => ({ row, quantity: row.quantity }));
  for (const entry of settled.toReversed()) {
    const taken = Math.min(surplus, entry.quantity);
    entry.quantity -= taken;
    surplus -= taken;
  }
  const raised = settled.find(({ row }) => !row.isFull);
  if (raised) {
    raised.quantity += Math.min(missing, MAX_QUANTITY - raised.quantity);
  }
  return {
    rows: settled.map(({ row, quantity }) => ({
      row,
      quantity,
      printing: printingIdOf(row.card) === printing?.id ? null : printing,
    })),
    added:
      missing > 0 && !raised
        ? [{ quantity: Math.min(MAX_QUANTITY, missing), printing }]
        : [],
  };
}

/**
 * The rows that change printing, by the line that names it.
 *
 * With as many lines as rows, each line is its row's, as the text lists them. Otherwise the lines
 * that name no printing are served first: they must find the printings they stand for.
 *
 * @param lines - the lines no row answers yet, in the text's order
 * @param rows - the rows in no printing a line names, in the deck's order
 */
function rowsToReprint(
  lines: readonly WantedCopies[],
  rows: readonly HeldRow[]
): ReadonlyMap<WantedCopies, HeldRow> {
  const unprinted = lines.filter((line) => line.printing === null);
  // Every copy is kept as it is: a printing asked for beside them is a new row.
  if (copiesIn(unprinted) >= copiesIn(rows)) return new Map();
  const served =
    lines.length === rows.length
      ? lines
      : [...unprinted, ...lines.filter((line) => line.printing !== null)];
  return new Map(
    rows.flatMap((row, rank) => {
      const line = served[rank];
      return line?.printing ? [[line, row] as const] : [];
    })
  );
}

/**
 * The allotments, with the copies in any printing on a row the deck holds: when the other lines
 * took every row, those copies join the first of them, which is in the printing they stand for.
 */
function sharedOut(
  printed: readonly Allotment[],
  others: Allotment
): readonly Allotment[] {
  const host =
    others.rows.length === 0
      ? printed.find((allotment) => allotment.rows.length > 0)
      : undefined;
  if (!host) return [...printed, others];
  const { copies } = host;
  const quantity = copies.quantity + others.copies.quantity;
  return printed.map((allotment) =>
    allotment === host
      ? { ...host, copies: { ...copies, quantity } }
      : allotment
  );
}

/**
 * Settles the lines of one card, in one zone, on the rows the deck holds there.
 *
 * @param rows - the deck's rows of the card, in the deck's order; none for a card it lacks
 * @param lines - the text's lines for it, in the text's order; none for a card taken out
 * @returns each row once, with its copies and its new printing, and the copies to add
 */
export function settleLines(
  rows: readonly HeldRow[],
  lines: readonly WantedCopies[]
): SettledLines {
  const wanted = byPrinting(lines);
  const rowsIn = (line: WantedCopies) =>
    rows.filter((row) => printingIdOf(row.card) === line.printing?.id);
  const isNamed = (row: HeldRow) =>
    wanted.some((line) => line.printing?.id === printingIdOf(row.card));
  const reprinted = rowsToReprint(
    wanted.filter((line) => rowsIn(line).length === 0),
    rows.filter((row) => !isNamed(row))
  );
  const printed = wanted
    .filter((line) => line.printing !== null)
    .map((copies): Allotment => {
      const row = reprinted.get(copies);
      return { copies, rows: row ? [row] : rowsIn(copies) };
    });
  const taken = new Set(printed.flatMap((allotment) => allotment.rows));
  const others: Allotment = {
    copies: {
      quantity: copiesIn(wanted.filter((line) => line.printing === null)),
      printing: null,
    },
    rows: rows.filter((row) => !taken.has(row)),
  };
  const settled = sharedOut(printed, others).map(settleRows);
  return {
    rows: settled.flatMap((part) => part.rows),
    added: settled.flatMap((part) => part.added),
  };
}
