"use client";
/**
 * The source targets of the Mana base check (I-58 requirements 3.1 to 3.4 and 3.7): each colour's
 * target, named by its entry in Karsten's 99-card column and the spell that drives it, a folded
 * table of the cards behind it, every cost the table cannot place, and Karsten's own definition of
 * "consistent", with his article.
 *
 * Renders `buildColourSourceTargets`'s model (`lib/deck/colour-source-targets.ts`); it computes
 * nothing, and states no probability other than Karsten's definition.
 *
 * @module components/deck/ManaBaseSourceTargets
 */
import { useFormatter, useTranslations } from "next-intl";

import type {
  ColourLandSources,
  LandSources,
} from "@/lib/deck/colour-land-sources";
import type {
  ColourPartialSources,
  PartialSources,
} from "@/lib/deck/colour-partial-sources";
import type {
  ColourDemand,
  ColourSourceTargets,
  UnplacedCost,
} from "@/lib/deck/colour-source-targets";
import type { PipColor } from "@/lib/deck/mana-alignment";

import { ManaBaseDemandTable } from "./ManaBaseDemandTable";
import { ManaBaseLandSourcesNow } from "./ManaBaseLandSourcesNow";
import { ManaBasePartialSources } from "./ManaBasePartialSources";
import { NOTE_CLASS, SourceLink } from "./ManaBaseReferences";

/** A colour's mana symbol, written as the costs are, such as "{W}". */
function symbolOf(colour: PipColor): string {
  return `{${colour}}`;
}

/** One colour: its target and driver, the gold and past-the-table notes, and its demand table. */
function ColourTargetLine({
  line,
  now,
  partial,
}: {
  readonly line: ColourDemand;
  readonly now: ColourLandSources | undefined;
  readonly partial: ColourPartialSources | undefined;
}) {
  const t = useTranslations("deck.manaBaseCheck.sourceTargets");
  const colourNames = useTranslations("deck.stats.color");
  const { target } = line;
  const colour = colourNames(line.colour);
  const symbol = symbolOf(line.colour);
  const driver = target.driver.name;
  return (
    <li className="py-1">
      <p className="text-xs text-[var(--text-primary)]">
        {t(target.driver.commander ? "targetByCommander" : "target", {
          colour,
          symbol,
          sources: target.sources,
          cost: target.driver.cost,
          entry: target.entry.entry,
          driver,
        })}
      </p>
      {now && (
        <ManaBaseLandSourcesNow
          now={now}
          symbol={symbol}
          driver={driver}
          driverManaValue={target.manaValue}
        />
      )}
      {partial && (
        <ManaBasePartialSources
          partial={partial}
          symbol={symbol}
          driver={driver}
          driverManaValue={target.manaValue}
        />
      )}
      {target.driver.gold && (
        <p className={NOTE_CLASS}>
          {t("gold", { base: target.entry.sources, driver })}
        </p>
      )}
      {target.entry.kind === "nearest-lower" && (
        <p className={NOTE_CLASS}>
          {t("nearestLower", {
            asked: target.entry.asked,
            entry: target.entry.entry,
          })}
        </p>
      )}
      <ManaBaseDemandTable
        colour={colour}
        symbol={symbol}
        spells={line.spells}
        groups={line.demand}
      />
    </li>
  );
}

/** A key of its own for a cost not placed: one cost may miss the table in two colours. */
function unplacedKey(unplaced: UnplacedCost): string {
  const colour =
    unplaced.reason === "more-pips-than-the-table" ? unplaced.colour : "";
  return [unplaced.reason, unplaced.name, unplaced.cost, colour].join("|");
}

/** The costs the table cannot place, each named with the reason. */
function NotPlacedList({ costs }: { readonly costs: readonly UnplacedCost[] }) {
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
          symbol: symbolOf(unplaced.colour),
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

/**
 * The Mana base check's source targets: one line per colour the deck asks for, the costs the
 * table cannot place, and what Karsten means by "consistent", with the source.
 *
 * @param props.targets - the targets `buildColourSourceTargets` returned for the deck
 * @param props.landSources - each colour's land sources now, from `countColourLandSources`
 * @param props.partialSources - each colour's partial sources, from `countColourPartialSources`
 */
export function ManaBaseSourceTargets({
  targets,
  landSources,
  partialSources,
}: {
  readonly targets: ColourSourceTargets;
  readonly landSources: LandSources;
  readonly partialSources: PartialSources;
}) {
  const t = useTranslations("deck.manaBaseCheck.sourceTargets");
  const format = useFormatter();
  const nowByColour = new Map(
    landSources.colours.map((now) => [now.colour, now])
  );
  const partialByColour = new Map(
    partialSources.colours.map((partial) => [partial.colour, partial])
  );
  const notChecked = [...landSources.notChecked, ...partialSources.notChecked];
  return (
    <div className="mt-2">
      <h4 className="text-xs text-[var(--text-secondary)] uppercase tracking-wide">
        {t("title")}
      </h4>
      {targets.colours.length === 0 ? (
        <p className={NOTE_CLASS}>{t("noColour")}</p>
      ) : (
        <ul className="divide-y divide-[var(--border)]">
          {targets.colours.map((line) => (
            <ColourTargetLine
              key={line.colour}
              line={line}
              now={nowByColour.get(line.colour)}
              partial={partialByColour.get(line.colour)}
            />
          ))}
        </ul>
      )}
      {notChecked.length > 0 && (
        <p className={NOTE_CLASS}>
          {t("notChecked", {
            names: format.list(notChecked, { type: "conjunction" }),
          })}
        </p>
      )}
      <NotPlacedList costs={targets.notPlaced} />
      <p className={`mt-1 ${NOTE_CLASS}`}>{t("consistent")}</p>
      <SourceLink source="sourceCounts" />
    </div>
  );
}
