/**
 * What a printing rule would change in a stored deck (I-57 slice 9, requirements 4.1 and 4.2).
 *
 * Deck building, application, pure. The rule has already chosen a printing for each card name; this
 * compares it with every row, in every zone. The preview and the write both go through
 * `reviewPrintings`, so the server writes only what it would show again.
 *
 * Not responsible for: choosing the printings (`printings-for-player.ts`), or the write
 * (`printing-change-set.ts`).
 *
 * @module deck/printing-review
 */
import { printingSourceOf } from "@/lib/printing/printing-source";
import { printingTreatments } from "@/lib/printing/printing-treatments";
import type { PrintingResolution } from "@/lib/printing/resolve-printings";
import type { ScryfallCard } from "@/lib/scryfall/types";
import {
  commandSlotOf,
  type CommandSlot,
  type CommandSlotFlags,
} from "./bulk-edit-command-zone";
import type { StoredDeckCard } from "./deck-repository-port";
import {
  startsChecked,
  type KeptCost,
  type PrintingDetails,
  type PrintingReview,
  type PrintingReviewLine,
  type UndecidedCard,
} from "./printing-review-answer";
import { printingColumns } from "./store-card-faces";

/** The printing the rule chose for a card. */
export type ChosenPrinting = Extract<
  PrintingResolution,
  { readonly kind: "chosen" }
>;

/** What the review reads of a row about to be saved: which card, in which printing, and where. */
export type NewPrintingRow = CommandSlotFlags &
  Pick<StoredDeckCard, "name" | "scryfallId" | "zone" | "printingSource">;

/** The same of a row that has an id. */
export type PrintingRow = NewPrintingRow & Pick<StoredDeckCard, "id">;

/** A row, and the other printing the rule gives it. */
export interface PrintingChange<Row = StoredDeckCard> {
  readonly row: Row;
  readonly decision: ChosenPrinting;
}

/** Every row of a deck, by what the rule does to it. */
export interface ReviewedPrintings<Row = StoredDeckCard> {
  readonly changes: readonly PrintingChange<Row>[];
  readonly undecided: readonly UndecidedCard[];
  readonly followingCount: number;
  /** The rows that keep their printing whatever the player checks. */
  readonly keptRows: readonly Row[];
}

/** Where a row is: its seat in the command zone, or its zone. */
type Place = CommandSlot | "main" | "sideboard" | "maybeboard";

/** The places in reading order; a zone this build does not know goes last. */
const PLACES: readonly string[] = [
  "commander",
  "partner",
  "companion",
  "main",
  "sideboard",
  "maybeboard",
] satisfies readonly Place[];

const placeOf = (row: NewPrintingRow): string => commandSlotOf(row) ?? row.zone;

const rankOf = (row: NewPrintingRow): number => {
  const rank = PLACES.indexOf(placeOf(row));
  return rank === -1 ? PLACES.length : rank;
};

/** The rows as the player reads them: the command zone, the main deck, then the other zones. */
export const inReadingOrder = <Row extends NewPrintingRow>(
  cards: readonly Row[]
): readonly Row[] => cards.toSorted((a, b) => rankOf(a) - rankOf(b));

/**
 * Most different cards one request asks the rule about: three times a Commander deck, for a deck
 * with a long Considering list. The rest of the deck is said to be left out.
 */
const MAX_REVIEWED_NAMES = 300;

/** The names to ask the rule about, each once, the deck itself before its other zones. */
export const namesToReview = (
  cards: readonly NewPrintingRow[]
): readonly string[] =>
  [...new Set(inReadingOrder(cards).map(({ name }) => name))].slice(
    0,
    MAX_REVIEWED_NAMES
  );

/** One printing in one place: a deck holds it in one row. */
const spotOf = (row: NewPrintingRow, scryfallId: string) =>
  `${placeOf(row)} ${scryfallId}`;

/**
 * @param cards - rows of one deck; all the rows of a card are given together, or none
 * @param decisions - what the rule came to, by card name; a card absent was not asked about
 * @param held - rows of the same deck that are not reviewed: none of `cards` takes a printing one of
 *   them holds in the same place
 * @returns the rows by what the rule does to them, in reading order
 */
export function reviewPrintings<Row extends PrintingRow>(
  cards: readonly Row[],
  decisions: ReadonlyMap<string, PrintingResolution>,
  held: readonly NewPrintingRow[] = []
): ReviewedPrintings<Row> {
  const rows = inReadingOrder(cards);
  const takenSpots = new Set(
    [...rows, ...held].map((row) => spotOf(row, row.scryfallId))
  );
  const changed = new Map<string, ChosenPrinting>();
  // Two rows of a card may meet in one printing. The row that starts checked takes it: the other is
  // a printing the player chose.
  const byClaim = rows.toSorted(
    (a, b) => Number(isPick(a)) - Number(isPick(b))
  );
  for (const row of byClaim) {
    const decision = decisions.get(row.name);
    if (decision?.kind !== "chosen") continue;
    const spot = spotOf(row, decision.printing.id);
    if (takenSpots.has(spot)) continue;
    takenSpots.add(spot);
    changed.set(row.id, decision);
  }

  const changes: PrintingChange<Row>[] = [];
  const undecided: UndecidedCard[] = [];
  const keptRows: Row[] = [];
  for (const row of rows) {
    const { id, name, scryfallId } = row;
    const decision = changed.get(id);
    if (decision) {
      changes.push({ row, decision });
      continue;
    }
    keptRows.push(row);
    const resolution = decisions.get(name);
    if (resolution?.kind !== "chosen") {
      undecided.push({ name, why: resolution?.kind ?? "overLimit" });
    } else if (resolution.printing.id !== scryfallId) {
      undecided.push({ name, why: "twin" });
    }
  }
  return {
    changes,
    undecided,
    keptRows,
    followingCount: keptRows.length - undecided.length,
  };
}

const isPick = ({ printingSource }: PrintingRow) =>
  !startsChecked(printingSourceOf(printingSource));

/** The commanders and the main deck, which the Deck Price panel counts (CR 903.5a, CR 100.4). */
const isPlayed = (row: StoredDeckCard): boolean =>
  ["commander", "partner", "main"].includes(placeOf(row));

const detailsOf = (printing: ScryfallCard): PrintingDetails => ({
  setCode: printing.set ?? "",
  setName: printing.set_name ?? "",
  collectorNumber: printing.collector_number ?? "",
  treatments: printingTreatments(printing),
});

function lineOf(
  { row, decision }: PrintingChange,
  current: ScryfallCard | undefined
): PrintingReviewLine {
  const { price, imageUri } = printingColumns(
    decision.printing,
    decision.source
  );
  return {
    cardId: row.id,
    name: row.name,
    quantity: row.quantity,
    isPlayed: isPlayed(row),
    current: {
      source: printingSourceOf(row.printingSource),
      imageUri: row.imageUri,
      priceUsd: row.price,
      details: current ? detailsOf(current) : null,
    },
    proposed: {
      scryfallId: decision.printing.id,
      source: decision.source,
      imageUri,
      priceUsd: price,
      details: detailsOf(decision.printing),
      brokenExclusions:
        decision.source === "fallback" ? decision.brokenExclusions : [],
    },
  };
}

function costOf(rows: readonly StoredDeckCard[]): KeptCost {
  let usd = 0;
  let pricedCount = 0;
  const unpriced: string[] = [];
  for (const { name, price, quantity } of rows) {
    if (price === null) {
      unpriced.push(name);
    } else {
      usd += price * quantity;
      pricedCount += 1;
    }
  }
  return { usd, pricedCount, unpriced };
}

/**
 * The review as the page shows it.
 *
 * @param review - from {@link reviewPrintings}
 * @param currentPrintings - the printings the changed rows hold, by id; one Scryfall did not
 *   describe is absent
 */
export function answerOfReview(
  { changes, undecided, keptRows, followingCount }: ReviewedPrintings,
  currentPrintings: ReadonlyMap<string, ScryfallCard>
): Omit<PrintingReview, "deckVersion"> {
  const named = new Map(
    undecided.map((card) => [`${card.why} ${card.name}`, card])
  );
  return {
    lines: changes.map((change) =>
      lineOf(change, currentPrintings.get(change.row.scryfallId))
    ),
    followingCount,
    undecided: [...named.values()],
    kept: costOf(keptRows.filter(isPlayed)),
  };
}
