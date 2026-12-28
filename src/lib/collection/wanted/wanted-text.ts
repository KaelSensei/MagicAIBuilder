/**
 * The wanted list as text, in the deck text format the paste reads back (I-56 requirement 1.6).
 *
 * Collection context, pure. A line holds the copies, the card, an exact printing and a foil or
 * etched finish. It has no place for the rest, which the page says beside its buttons: the
 * language, the condition, the priority, gifts and trades, "any printing from this set" and "not
 * foil".
 *
 * @module collection/wanted/wanted-text
 */
import { listedCardLine } from "@/lib/deck/exports/card-line";
import {
  sourcePrinting,
  type MarkedFinish,
  type SourcePrinting,
} from "@/lib/deck/line-printing";
import type { WantedFinish, WantedItem } from "./wanted-item";

/** The printing as a line can name it: by its Scryfall id when its number has a form no line has. */
const printingOf = ({
  scryfallId,
  setCode,
  collectorNumber,
}: WantedItem): SourcePrinting =>
  sourcePrinting({ setCode, collectorNumber }) ?? { scryfallId };

function markOf(finish: WantedFinish): MarkedFinish | undefined {
  return finish === "foil" || finish === "etched" ? finish : undefined;
}

/** @returns one line per item, in the order given; "" for none */
export function wantedListText(items: readonly WantedItem[]): string {
  return items
    .map((item) =>
      listedCardLine({
        quantity: item.quantity,
        name: item.cardName,
        printing: item.strictness === "exact" ? printingOf(item) : undefined,
        finish: markOf(item.finish),
      })
    )
    .join("\n");
}
