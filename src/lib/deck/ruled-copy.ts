/**
 * The printings a player's rule gives to cards copied from another player: every card of a forked
 * deck, or the cards of a package about to join a deck (I-57 slice 8, requirements 2.4 and 3.3).
 *
 * Deck building, application, pure. The rows follow `reviewPrintings`, as when the rule is applied
 * to a deck: a printing takes one row of a zone, and a card the rule cannot settle keeps its own.
 *
 * Not responsible for: asking the rule (`lib/api/rule-for-copy.ts`), or writing the rows.
 *
 * @module deck/ruled-copy
 */
import type { PrintingResolution } from "@/lib/printing/resolve-printings";
import type { PrintingSource } from "@/lib/printing/printing-source";
import type { PrintingsFrom } from "./added-printings";
import type { CopiedPrintings } from "./copied-printings";
import { reviewPrintings, type NewPrintingRow } from "./printing-review";
import type { UndecidedCard } from "./printing-review-answer";
import { printingColumns } from "./store-card-faces";
import type { PrintingColumns } from "./types";

/** A row about to be saved, in the source's printing. */
export type CopiedRow = NewPrintingRow & { readonly quantity: number };

/** The same, under the index its answer is given by. */
interface NumberedRow extends CopiedRow {
  readonly id: string;
  readonly index: number;
}

const numbered = (rows: readonly CopiedRow[]): readonly NumberedRow[] =>
  rows.map((row, index) => ({ ...row, id: `${index}`, index }));

/** A copy under the rule. */
export interface RuledCopy {
  /** The printing of each row the rule decided, by the row's index; the others keep theirs. */
  readonly columns: ReadonlyMap<number, PrintingColumns>;
  readonly printings: CopiedPrintings;
}

/** The copies of each reason; a card the rule left alone has the source's printing. */
function countBySource(
  rows: readonly CopiedRow[],
  columns: ReadonlyMap<number, PrintingColumns>
): CopiedPrintings["bySource"] {
  const counts = new Map<PrintingSource, PrintingsFrom>();
  for (const [index, { name, quantity }] of rows.entries()) {
    const source = columns.get(index)?.printingSource ?? "source";
    const { copies = 0, names = [] } = counts.get(source) ?? {};
    counts.set(source, {
      copies: copies + quantity,
      names: names.includes(name) ? names : [...names, name],
    });
  }
  return [...counts].map(([source, from]) => ({ source, ...from }));
}

/** Each card once per reason. */
const eachOnce = (
  cards: readonly UndecidedCard[]
): readonly UndecidedCard[] => [
  ...new Map(cards.map((card) => [`${card.why} ${card.name}`, card])).values(),
];

/**
 * @param rows - the rows to save, in the source's printings
 * @param decisions - what the rule came to, by card name; a card absent was not asked about
 * @param held - the rows of the deck they join, none for a new deck
 * @returns the copy, or null when Scryfall did not answer for one of the cards: nothing is then to
 *   be saved
 */
export function ruledCopyOf(
  rows: readonly CopiedRow[],
  decisions: ReadonlyMap<string, PrintingResolution>,
  held: readonly NewPrintingRow[] = []
): RuledCopy | null {
  return copyOf({ rows, reviewed: numbered(rows), decisions, held });
}

/**
 * The same for a player who saved no rule: only the cards they pinned are looked at, and nothing is
 * said of the others, which keep the source's printing (D-46).
 */
export function pinnedCopyOf(
  rows: readonly CopiedRow[],
  decisions: ReadonlyMap<string, PrintingResolution>,
  held: readonly NewPrintingRow[] = []
): RuledCopy | null {
  const isPinned = ({ name }: CopiedRow) => decisions.has(name);
  return copyOf({
    rows,
    reviewed: numbered(rows).filter(isPinned),
    decisions,
    held: [...held, ...rows.filter((row) => !isPinned(row))],
  });
}

/** The copy of `rows` when only `reviewed` may change printing. */
function copyOf({
  rows,
  reviewed,
  decisions,
  held,
}: {
  readonly rows: readonly CopiedRow[];
  readonly reviewed: readonly NumberedRow[];
  readonly decisions: ReadonlyMap<string, PrintingResolution>;
  readonly held: readonly NewPrintingRow[];
}): RuledCopy | null {
  const { changes, undecided } = reviewPrintings(reviewed, decisions, held);
  if (undecided.some(({ why }) => why === "unavailable")) return null;

  const changed = new Set(changes.map(({ row }) => row.index));
  const columns = new Map<number, PrintingColumns>();
  for (const { index, name, scryfallId } of reviewed) {
    const decision = decisions.get(name);
    if (decision?.kind !== "chosen") continue;
    // A row in the rule's printing already is no change, but its reason is now the player's rule.
    if (changed.has(index) || decision.printing.id === scryfallId) {
      columns.set(index, printingColumns(decision.printing, decision.source));
    }
  }
  return {
    columns,
    printings: {
      bySource: countBySource(rows, columns),
      undecided: eachOnce(undecided),
    },
  };
}
