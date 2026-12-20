"use client";
/**
 * The source targets of the Mana base check (I-58 requirements 3.1 to 3.4 and 3.7): each colour's
 * target, named by its entry in Karsten's 99-card column and the spell that drives it, a folded
 * table of the cards behind it, every cost the table cannot place (`ManaBaseNotPlacedList`), and
 * Karsten's own definition of "consistent", with his article.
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
} from "@/lib/deck/colour-source-targets";

import { manaSymbolOf } from "./mana-symbol";
import { ManaBaseDemandTable } from "./ManaBaseDemandTable";
import {
  ManaBaseLandSourcesNow,
  ManaBaseNotFirstLands,
} from "./ManaBaseLandSourcesNow";
import { ManaBaseNotPlacedList } from "./ManaBaseNotPlacedList";
import { ManaBasePartialSources } from "./ManaBasePartialSources";
import { NOTE_CLASS, SourceLink } from "./ManaBaseReferences";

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
  const symbol = manaSymbolOf(line.colour);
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
      <ManaBaseNotFirstLands notFirst={landSources.notFirst} />
      {notChecked.length > 0 && (
        <p className={NOTE_CLASS}>
          {t("notChecked", {
            names: format.list(notChecked, { type: "conjunction" }),
          })}
        </p>
      )}
      <ManaBaseNotPlacedList costs={targets.notPlaced} />
      <p className={`mt-1 ${NOTE_CLASS}`}>{t("consistent")}</p>
      <SourceLink source="sourceCounts" />
    </div>
  );
}
