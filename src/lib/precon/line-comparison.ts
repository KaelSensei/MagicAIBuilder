/**
 * Loads one product line's comparison with what its page draws beside it: the
 * set's name and each deck's face commander (I-106 slice 2).
 *
 * Deck analysis, use case. The cards, the combo lookup and the clock are
 * ports; `line-comparison-read.ts` wires the real ones. Every card of the line
 * is asked in one read, so a deck adds no request of its own to Scryfall.
 *
 * @module precon/line-comparison
 */
import {
  comparePrecons,
  latestVersionsOf,
  type PreconComparison,
  type PreconSignals,
} from "@/lib/deck/precon-comparison";
import type { PlatformCardReader } from "@/lib/scryfall/card-platform-lookup";
import type { Combo, DeckComboQuery } from "@/modules/combos";
import type { Catalogue, PreconVersion } from "./catalogue";
import { lineSignalsOf } from "./line-signals";
import {
  faceCommanderOf,
  readPreconCards,
  setNameOf,
  type CardsById,
  type FaceCommander,
} from "./precon-cards";

/** The comparison of a line the catalogue holds. */
export type ComparedLine = Extract<PreconComparison, { kind: "compared" }>;

/** What the comparison page shows of one line. Plain data: it crosses to the browser. */
export interface LineComparison {
  readonly comparison: ComparedLine;
  /** The set's name as Scryfall writes it, or `null` when no card of the set was read. */
  readonly setName: string | null;
  /** The latest day a source list was read, `YYYY-MM-DD`: the catalogue's date. */
  readonly listsReadOn: string;
  /** By deck id. */
  readonly faces: Readonly<Record<string, FaceCommander>>;
}

/** What the loader reads through. */
export interface LineComparisonPorts {
  readonly catalogue: Catalogue;
  readonly cards: PlatformCardReader;
  /** The combos of a list, or `null` when the lookup failed. */
  readonly combosOf: (
    query: DeckComboQuery
  ) => Promise<readonly Combo[] | null>;
  readonly now: () => Date;
}

/** Loads a line by its set code; `null` when the catalogue holds no such line. */
export type LoadLineComparison = (
  line: string
) => Promise<LineComparison | null>;

/**
 * @param ports - the catalogue, the card reader, the combo lookup and the clock
 * @returns the loader. A card read or a combo lookup that fails never fails the
 *   line: the cells that needed it say so
 */
export function makeLoadLineComparison(
  ports: LineComparisonPorts
): LoadLineComparison {
  return async (line) => {
    const precons = latestVersionsOf(ports.catalogue, line);
    if (precons.length === 0) return null;

    const cards = await readPreconCards(ports.cards, precons);
    const readOn = ports.now().toISOString().slice(0, 10);
    const signals = new Map(
      await Promise.all(
        precons.map(async (precon): Promise<[string, PreconSignals]> => {
          const query = comboQueryOf(precon, cards);
          const combos = query && (await ports.combosOf(query));
          return [precon.id, lineSignalsOf(precon, { cards, combos, readOn })];
        })
      )
    );
    const comparison = comparePrecons(ports.catalogue, line, signals);
    if (comparison.kind === "unknownLine") return null;

    return {
      comparison,
      setName: setNameOf(line, cards),
      listsReadOn: latestDay(precons),
      faces: Object.fromEntries(
        precons.map((precon) => [precon.id, faceCommanderOf(precon, cards)])
      ),
    };
  };
}

/**
 * @param comparison - a line's comparison
 * @returns whether a signal could not be read, so the answer is worth asking again
 */
export function hasUnavailableCells(comparison: ComparedLine): boolean {
  return comparison.rows.some((row) =>
    row.cells.some((cell) => cell.label === "unavailable")
  );
}

/** The list by card name, or `null` when a card is missing: its combos would be incomplete. */
function comboQueryOf(
  precon: PreconVersion,
  cards: CardsById
): DeckComboQuery | null {
  const commanders: string[] = [];
  const main: string[] = [];
  for (const line of precon.cards) {
    const card = cards.get(line.scryfallId);
    if (card === undefined) return null;
    (line.zone === "commander" ? commanders : main).push(card.name);
  }
  return { commanders, main };
}

function latestDay(precons: readonly PreconVersion[]): string {
  return precons.reduce(
    (latest, { sourceReadAt }) =>
      sourceReadAt > latest ? sourceReadAt : latest,
    ""
  );
}
