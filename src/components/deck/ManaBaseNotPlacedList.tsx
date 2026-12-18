"use client";
/**
 * The costs the Mana base check's source table cannot place (I-58 requirement 3.4), each named
 * with the reason: an X cost, a symbol the check does not know, more pips than the table, or
 * mana other than the five colours.
 *
 * Renders `buildColourSourceTargets`'s `notPlaced` (`lib/deck/colour-source-targets.ts`); it
 * computes nothing.
 *
 * @module components/deck/ManaBaseNotPlacedList
 */
import { useFormatter, useTranslations } from "next-intl";

import type { UnplacedCost } from "@/lib/deck/colour-source-targets";

import { manaSymbolOf } from "./mana-symbol";
import { NOTE_CLASS } from "./ManaBaseReferences";

/** A key of its own for a cost not placed: one cost may miss the table in two colours. */
function unplacedKey(unplaced: UnplacedCost): string {
  const colour =
    unplaced.reason === "more-pips-than-the-table" ? unplaced.colour : "";
  return [unplaced.reason, unplaced.name, unplaced.cost, colour].join("|");
}

/**
 * The costs the table cannot place, each named with the reason, or nothing when every cost fits.
 *
 * @param props.costs - the costs `buildColourSourceTargets` could not place
 */
export function ManaBaseNotPlacedList({
  costs,
}: {
  readonly costs: readonly UnplacedCost[];
}) {
  const t = useTranslations("deck.manaBaseCheck.sourceTargets.notPlaced");
  const format = useFormatter();
  const lineOf = (unplaced: UnplacedCost): string => {
    const { name, cost } = unplaced;
    switch (unplaced.reason) {
      case "x-cost":
        return t("xCost", { name, cost });
      case "unknown-symbol":
        return t("unknownSymbol", { name, cost });
      case "more-pips-than-the-table":
        return t("tooManyPips", {
          name,
          cost,
          pips: unplaced.pips,
          symbol: manaSymbolOf(unplaced.colour),
        });
      case "other-mana":
        return t("otherMana", {
          name,
          cost,
          symbols: format.list(
            unplaced.symbols.map((symbol) => t(`symbol.${symbol}`)),
            { type: "conjunction" }
          ),
        });
    }
    const exhaustive: never = unplaced;
    return exhaustive;
  };
  if (costs.length === 0) return null;
  return (
    <div className="mt-1">
      <p className={NOTE_CLASS}>{t("title")}</p>
      <ul className={`list-disc pl-4 ${NOTE_CLASS}`}>
        {costs.map((unplaced) => (
          <li key={unplacedKey(unplaced)}>{lineOf(unplaced)}</li>
        ))}
      </ul>
    </div>
  );
}
