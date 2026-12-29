/**
 * A reviewed change set: the lines a player reviewed and applied to a deck in one press, kept so
 * that one press takes them back (I-58 slice 16, requirements 7.3 to 7.5).
 *
 * Deck building, pure. It says what a line is, builds the lines from an edit and reads them back
 * from the database. Not responsible for: which cards an initiative proposes, taking the lines back
 * (`revert-plan.ts`) or storing them (`change-set-store.ts`).
 *
 * @module deck/change-set/change-set
 */
import { z } from "zod";
import type {
  DeckCardReprint,
  DeckCardResize,
  NewDeckCard,
  StoredDeckCard,
} from "@/lib/deck/deck-repository-port";

/** What proposed the change: I-76's completion, I-58's mana base, I-76's substitute, I-57's rule. */
export const CHANGE_SET_KINDS = [
  "completion",
  "manaBase",
  "substitute",
  "printingRule",
] as const;

/** What proposed a change set. */
export type ChangeSetKind = (typeof CHANGE_SET_KINDS)[number];

const copies = z.number().int().min(0);

/**
 * One line, by the id of the row it wrote. A line keeps what a revert compares or puts back, and no
 * more: a removed row is kept whole, as a snapshot keeps it, so that no column of it is lost.
 */
const changeSetLineSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("add"),
    cardId: z.string(),
    name: z.string(),
    quantity: copies,
    scryfallId: z.string(),
    category: z.string(),
    zone: z.string(),
    /** The note the row came with; absent without one. */
    notes: z.string().optional(),
  }),
  z.object({
    action: z.literal("resize"),
    cardId: z.string(),
    name: z.string(),
    from: copies,
    to: copies,
  }),
  z.object({
    action: z.literal("remove"),
    cardId: z.string(),
    name: z.string(),
    quantity: copies,
    /** The whole `DeckCard` row, read back by `restoredDeckCards`. */
    row: z.unknown(),
  }),
  z.object({
    action: z.literal("reprint"),
    cardId: z.string(),
    name: z.string(),
    quantity: copies,
    /** Every column a printing decides, as `DeckCardReprint` writes them. */
    from: z.object({
      scryfallId: z.string(),
      imageUri: z.string(),
      artCropUri: z.string(),
      price: z.number().nullable(),
      /** Null in a line stored before rows held it (I-96). */
      priceEur: z.number().nullable().default(null),
      printingSource: z.string(),
    }),
    to: z.object({ scryfallId: z.string(), printingSource: z.string() }),
  }),
]);

/** One applied line of a change set. */
export type ChangeSetLine = z.infer<typeof changeSetLineSchema>;

const changeSetSchema = z.object({
  /** The version of the rule that proposed the lines (I-76 requirement 5.4). */
  ruleVersion: z.number().int(),
  lines: z.array(changeSetLineSchema),
});

/** The `DeckChangeSetApply.changeSet` JSON. */
export type ChangeSet = z.infer<typeof changeSetSchema>;

/**
 * @param stored - the JSON column
 * @throws {z.ZodError} when it is no change set, so that nothing is reverted from it
 */
export function readChangeSet(stored: unknown): ChangeSet {
  return changeSetSchema.parse(stored);
}

/** The row changes of a change set, as the deck repository writes them. */
export interface ChangeSetEdit {
  readonly removeCardIds: readonly string[];
  readonly quantityChanges: readonly DeckCardResize[];
  readonly addCards: readonly NewDeckCard[];
  /** Rows that change printing; none when left out. A row is not also named above. */
  readonly printingChanges?: readonly DeckCardReprint[];
}

/** The rows an edit was written on, and the rows it added. */
interface WrittenRows {
  readonly before: readonly StoredDeckCard[];
  readonly added: readonly StoredDeckCard[];
}

/**
 * The lines of an edit once it is written.
 *
 * @param edit - its removals, resizes and new printings
 * @param rows - every row of the deck before it, and the rows it added
 * @throws when the edit names a row the deck did not hold
 */
export function linesOfEdit(
  edit: Pick<
    ChangeSetEdit,
    "removeCardIds" | "quantityChanges" | "printingChanges"
  >,
  { before, added }: WrittenRows
): ChangeSetLine[] {
  const rows = new Map(before.map((row) => [row.id, row]));
  const rowOf = (cardId: string) => {
    const row = rows.get(cardId);
    if (row === undefined)
      throw new Error("A line names a row not in the deck");
    return row;
  };
  return [
    ...edit.removeCardIds.map((cardId): ChangeSetLine => {
      const row = rowOf(cardId);
      const { name, quantity } = row;
      return { action: "remove", cardId, name, quantity, row };
    }),
    ...edit.quantityChanges.map(({ cardId, quantity }): ChangeSetLine => {
      const { name, quantity: from } = rowOf(cardId);
      return { action: "resize", cardId, name, from, to: quantity };
    }),
    ...(edit.printingChanges ?? []).map(
      ({ cardId, scryfallId, printingSource }): ChangeSetLine => {
        const { name, quantity, ...row } = rowOf(cardId);
        return {
          action: "reprint",
          cardId,
          name,
          quantity,
          from: {
            scryfallId: row.scryfallId,
            imageUri: row.imageUri,
            artCropUri: row.artCropUri,
            price: row.price,
            priceEur: row.priceEur,
            printingSource: row.printingSource,
          },
          to: { scryfallId, printingSource },
        };
      }
    ),
    ...added.map(
      ({
        id,
        name,
        quantity,
        scryfallId,
        category,
        zone,
        notes,
      }): ChangeSetLine => ({
        action: "add",
        cardId: id,
        name,
        quantity,
        scryfallId,
        category,
        zone,
        ...(notes && { notes }),
      })
    ),
  ];
}

/**
 * How many copies of a card a change leaves, from how many. The same number on both sides is a card
 * that only changes printing.
 */
export interface CopiesMove {
  readonly name: string;
  readonly from: number;
  readonly to: number;
  /** Present when the copies are in Considering, so not in the deck that is played. */
  readonly inConsidering?: true;
}

/** Marks the copies of a row in Considering. */
export const inConsidering = ({
  zone,
}: {
  readonly zone: string;
}): Pick<CopiesMove, "inConsidering"> =>
  zone === "maybeboard" ? { inConsidering: true } : {};

/** A line as copies: what the player reads of it. */
export function copiesMoveOf(line: ChangeSetLine): CopiesMove {
  const { name } = line;
  switch (line.action) {
    case "add":
      return { name, from: 0, to: line.quantity, ...inConsidering(line) };
    case "resize":
      return { name, from: line.from, to: line.to };
    case "remove":
      return { name, from: line.quantity, to: 0 };
    case "reprint":
      return { name, from: line.quantity, to: line.quantity };
    default: {
      const unknown: never = line;
      return unknown;
    }
  }
}
