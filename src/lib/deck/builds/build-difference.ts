/**
 * What tells two lists of a deck apart: the main build, a build or a saved version (I-55 3.6, 3.8).
 *
 * Deck building, pure. It adds no comparison of its own: `diffBuild` finds the lines and the slots
 * that differ, `splitMoves` the copies that only changed place, and this module gives each
 * difference its kind. As in a build (I-55 1.3), a line has one printing, and another printing of
 * a card in the command zone is not a difference.
 *
 * @module deck/builds/build-difference
 */
import { lineKey } from "@/lib/deck/bulk-edit";
import {
  commandSlotOf,
  type CommandSlot,
} from "@/lib/deck/bulk-edit-command-zone";
import { diffBuild, type LineChange } from "@/lib/deck/deck-build";
import type { DeckZone } from "@/lib/deck/types";
import { splitMoves } from "@/lib/deck/zone-moves";
import { normalizeImportedName } from "@/lib/scryfall/name-index";
import { buildListOf, type BuildCard } from "./build-rows";
import { mainLines } from "./build-view";

/** Where a list holds a card. */
export type ListPlace = DeckZone | CommandSlot;

/** Every place, in the order a swap list names them. */
export const LIST_PLACES = [
  "main",
  "commander",
  "partner",
  "companion",
  "sideboard",
  "maybeboard",
] as const satisfies readonly ListPlace[];

/** The kinds of a difference, in the order they are shown. */
export const DIFFERENCE_KINDS = [
  "out",
  "in",
  "move",
  "quantity",
  "printing",
] as const;

/** One of {@link DIFFERENCE_KINDS}. */
export type DifferenceKind = (typeof DIFFERENCE_KINDS)[number];

/** One difference about one card. */
export interface DifferenceRow {
  readonly kind: DifferenceKind;
  readonly name: string;
  /** Copies that go, come or move; for another printing, the copies that have it. */
  readonly quantity: number;
  /** Null for a card that comes in. */
  readonly from: ListPlace | null;
  /** Null for a card that goes out. */
  readonly to: ListPlace | null;
  /** The card as the first list holds it at `from`, with that line's copies. */
  readonly before: BuildCard | null;
  /** The card as the second list holds it at `to`, with that line's copies. */
  readonly after: BuildCard | null;
}

/** A command-zone slot whose card is another; null for an empty slot. */
export interface SlotDifference {
  readonly slot: CommandSlot;
  readonly before: string | null;
  readonly after: string | null;
}

/** Every difference between two lists. */
export interface ListDifference {
  readonly slots: readonly SlotDifference[];
  /** By name, then kind, then place. The cards of `slots` are here too, at their slot. */
  readonly rows: readonly DifferenceRow[];
}

const isZone = (place: ListPlace): place is DeckZone =>
  place === "main" || place === "sideboard" || place === "maybeboard";

/** Whether a card goes out of the command zone or comes into it: its slot says so already. */
export const isSaidBySlot = ({ kind, from, to }: DifferenceRow): boolean =>
  (kind === "out" || kind === "in") &&
  [from, to].some((at) => at && !isZone(at));

/** How many differences the player is told of, each once. */
export const differenceCount = ({ slots, rows }: ListDifference): number =>
  slots.length + rows.filter((row) => !isSaidBySlot(row)).length;

/** Whether a card both lists hold has another printing in the second. */
export const isOtherPrinting = ({ before, after }: DifferenceRow): boolean =>
  before !== null && after !== null && before.scryfallId !== after.scryfallId;

type CardAt = (name: string, place: ListPlace) => BuildCard | null;

function cardsByPlace(cards: readonly BuildCard[]): CardAt {
  const lines = mainLines(cards);
  const slots = new Map(cards.map((card) => [commandSlotOf(card), card]));
  return (name, place) =>
    (isZone(place) ? lines.get(lineKey(name, place)) : slots.get(place)) ??
    null;
}

/** What happened to one card, place by place. */
interface CardChanges {
  readonly name: string;
  readonly copies: Map<ListPlace, number>;
  readonly lines: LineChange[];
}

/**
 * @param before - every card of the first list
 * @param after - every card of the second one
 * @returns what goes out of the first list, comes in, moves or changes to make the second
 */
export function differenceBetween(
  before: readonly BuildCard[],
  after: readonly BuildCard[]
): ListDifference {
  const changed = new Map<string, CardChanges>();
  const changesOf = (name: string): CardChanges => {
    const key = normalizeImportedName(name);
    const held = changed.get(key) ?? { name, copies: new Map(), lines: [] };
    changed.set(key, held);
    return held;
  };
  const slots: SlotDifference[] = [];
  for (const change of diffBuild(buildListOf(before), buildListOf(after))) {
    if (change.target === "commandSlot") {
      const { slot, expected, value } = change;
      slots.push({ slot, before: expected, after: value });
      if (expected) changesOf(expected).copies.set(slot, -1);
      if (value) changesOf(value).copies.set(slot, 1);
    } else {
      const { copies, lines } = changesOf(change.name);
      copies.set(change.zone, copiesGained(change));
      lines.push(change);
    }
  }
  const [cardBefore, cardAfter] = [cardsByPlace(before), cardsByPlace(after)];
  return {
    slots,
    rows: [...changed.values()]
      .flatMap((card) => rowsOf(card, cardBefore, cardAfter))
      .toSorted(inShownOrder),
  };
}

const copiesGained = ({ expected, value }: LineChange): number =>
  (value?.quantity ?? 0) - (expected?.quantity ?? 0);

function rowsOf(
  { name, copies, lines }: CardChanges,
  cardBefore: CardAt,
  cardAfter: CardAt
): readonly DifferenceRow[] {
  const row = (
    kind: DifferenceKind,
    quantity: number,
    { from = null, to = null }: Partial<Pick<DifferenceRow, "from" | "to">>
  ): DifferenceRow => ({
    kind,
    name,
    quantity,
    from,
    to,
    before: from && cardBefore(name, from),
    after: to && cardAfter(name, to),
  });
  const { moves, rest } = splitMoves(
    new Map(LIST_PLACES.map((place) => [place, copies.get(place) ?? 0]))
  );
  const inBothLists = lines.filter(
    ({ expected, value }) => expected !== null && value !== null
  );
  // Beside a move, "4 copies, then 1" would count the copies that moved a second time.
  const recounted = new Set<ListPlace>(
    moves.length > 0 ? [] : inBothLists.map(({ zone }) => zone)
  );
  return [
    ...moves.map(({ from, to, quantity }) =>
      row("move", quantity, { from, to })
    ),
    ...[...rest].map(([place, gained]) => {
      if (recounted.has(place)) {
        return row("quantity", Math.abs(gained), { from: place, to: place });
      }
      return gained < 0
        ? row("out", -gained, { from: place })
        : row("in", gained, { to: place });
    }),
    ...inBothLists.flatMap(({ zone, expected, value }) =>
      expected?.printing === value?.printing ||
      (recounted.has(zone) && rest.has(zone))
        ? []
        : [row("printing", value?.quantity ?? 0, { from: zone, to: zone })]
    ),
  ];
}

const placeRank = ({ from, to }: DifferenceRow): number =>
  LIST_PLACES.findIndex((place) => place === (from ?? to));

function inShownOrder(left: DifferenceRow, right: DifferenceRow): number {
  // By code unit, as `orderedCards`: the order never depends on a language.
  if (left.name !== right.name) return left.name < right.name ? -1 : 1;
  return kindRank(left) - kindRank(right) || placeRank(left) - placeRank(right);
}

const kindRank = ({ kind }: DifferenceRow): number =>
  kind === "move" ? -1 : DIFFERENCE_KINDS.indexOf(kind);
