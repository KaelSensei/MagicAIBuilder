/**
 * In which order the printings of a plan are looked up, when the plan is longer than one preview
 * (I-56 slice 2).
 *
 * Collection context, domain, pure. Cards of one name stay together: two languages of a printing are
 * one wish, and an item of the list is only no longer needed when no line of its card asks for it.
 *
 * @module collection/wanted/fill/reading-order
 */
import type { AcquisitionPlanItem } from "@/lib/collection/acquisition-plan";
import type { WantedItem } from "@/lib/collection/wanted/wanted-item";
import { isAllProxied } from "./plan-wishes";

/** The lines of one card. */
type SameCard = readonly AcquisitionPlanItem[];

/** The lines to look up. */
export interface ReadingOrder {
  /**
   * Those the player chose, those the list tells the printing of, and those of a card the plan put on
   * the list: without them, no change to that item is certain.
   */
  readonly first: readonly AcquisitionPlanItem[];
  /** The others, in parts of `size` lines or a few more, the cards that are all proxied last. */
  readonly parts: readonly (readonly AcquisitionPlanItem[])[];
}

/** Decks name a card by its front face or by both, in either case. */
const cardNameKey = (name: string): string =>
  name.split("/")[0].trim().toLowerCase();

const inParts = (
  cards: readonly SameCard[],
  size: number
): AcquisitionPlanItem[][] => {
  const parts: AcquisitionPlanItem[][] = [];
  for (const lines of cards) {
    const last = parts.at(-1);
    if (last && last.length < size) last.push(...lines);
    else parts.push([...lines]);
  }
  return parts;
};

/**
 * @param list - the player's items
 * @param chosen - the printings the player confirmed
 * @param size - how many lines one part holds at least, but for the last
 */
export function readingOrder(
  plan: readonly AcquisitionPlanItem[],
  list: readonly WantedItem[],
  {
    chosen,
    size,
  }: { readonly chosen: ReadonlySet<string>; readonly size: number }
): ReadingOrder {
  const known = new Set(list.map(({ scryfallId }) => scryfallId));
  const ofPlan = new Set(
    list
      .filter(({ source }) => source === "plan")
      .map(({ cardName }) => cardNameKey(cardName))
  );
  const cards = [
    ...Map.groupBy(plan, ({ name }) => cardNameKey(name)).entries(),
  ];
  const isFirst = ([name, lines]: readonly [string, SameCard]) =>
    ofPlan.has(name) ||
    lines.some(({ scryfallId }) => chosen.has(scryfallId)) ||
    lines.every(({ scryfallId }) => known.has(scryfallId));
  const others = cards
    .filter((card) => !isFirst(card))
    .map(([, lines]) => lines);
  const isProxied = (lines: SameCard) => lines.every(isAllProxied);
  return {
    first: cards.filter(isFirst).flatMap(([, lines]) => lines),
    parts: inParts(
      [
        ...others.filter((lines) => !isProxied(lines)),
        ...others.filter(isProxied),
      ],
      size
    ),
  };
}
