"use client";
/**
 * The source targets of the Mana base check (I-58 requirements 3.1 to 3.4 and 3.7): each colour's
 * target, named by its entry in Karsten's 99-card column and the spell that drives it, which the
 * player can skip as not needed on curve (`ManaBaseNotOnCurve`), a folded table of the cards
 * behind it, every cost the table cannot place (`ManaBaseNotPlacedList`), and Karsten's own
 * definition of "consistent", with his article.
 *
 * Renders `buildColourSourceTargets`'s model (`lib/deck/colour-source-targets.ts`); it computes
 * nothing, and states no probability other than Karsten's definition.
 *
 * @module components/deck/ManaBaseSourceTargets
 */
import { useRef } from "react";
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
  SourceTargetLine,
} from "@/lib/deck/colour-source-targets";

import { manaSymbolOf } from "./mana-symbol";
import { ManaBaseDemandTable } from "./ManaBaseDemandTable";
import {
  ManaBaseLandSourcesNow,
  ManaBaseNotFirstLands,
} from "./ManaBaseLandSourcesNow";
import {
  NotOnCurveNote,
  SkipDriverButton,
  SkippedCards,
} from "./ManaBaseNotOnCurve";
import { ManaBaseNotPlacedList } from "./ManaBaseNotPlacedList";
import { ManaBasePartialSources } from "./ManaBasePartialSources";
import { NOTE_CLASS, SourceLink } from "./ManaBaseReferences";
import type { CardsNotOnCurve } from "./use-cards-not-on-curve";

/** What one colour's lines say of it. */
interface ColourProps {
  readonly line: ColourDemand;
  readonly now: ColourLandSources | undefined;
  readonly partial: ColourPartialSources | undefined;
  readonly notOnCurve: CardsNotOnCurve;
}

/** A colour's target and driver, its sources now, and the gold and past-the-table notes. */
function TargetAndDriver({
  line,
  target,
  now,
  partial,
}: Omit<ColourProps, "notOnCurve"> & { readonly target: SourceTargetLine }) {
  const t = useTranslations("deck.manaBaseCheck.sourceTargets");
  const colourNames = useTranslations("deck.stats.color");
  const symbol = manaSymbolOf(line.colour);
  const driver = target.driver.name;
  return (
    <>
      <p className="text-xs text-[var(--text-primary)]">
        {t(target.driver.commander ? "targetByCommander" : "target", {
          colour: colourNames(line.colour),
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
    </>
  );
}

/**
 * One colour: its target and driver, or that the player skipped every card that could set one, the
 * button that skips the driver, the skipped cards, and its demand table.
 */
function ColourTargetLine({ line, now, partial, notOnCurve }: ColourProps) {
  const t = useTranslations("deck.manaBaseCheck.sourceTargets");
  const colourNames = useTranslations("deck.stats.color");
  const { target } = line;
  const colour = colourNames(line.colour);
  const symbol = manaSymbolOf(line.colour);
  const lineRef = useRef<HTMLLIElement>(null);
  // A pressed button that goes away would drop the keyboard's place to the page: the line takes it
  const keepPlace = () => lineRef.current?.focus();
  const skip = (card: string) => {
    if (line.skipped.length === line.spells - 1) keepPlace();
    notOnCurve.skip(card);
  };
  const countAgain = (card: string) => {
    keepPlace();
    notOnCurve.countAgain(card);
  };
  return (
    <li ref={lineRef} tabIndex={-1} className="py-1">
      {target ? (
        <>
          <TargetAndDriver
            line={line}
            target={target}
            now={now}
            partial={partial}
          />
          <SkipDriverButton driver={target.driver.name} onSkip={skip} />
        </>
      ) : (
        <p className="text-xs text-[var(--text-primary)]">
          {t("notOnCurve.noTarget", { colour, symbol })}
        </p>
      )}
      <SkippedCards cards={line.skipped} onCountAgain={countAgain} />
      <ManaBaseDemandTable
        colour={colour}
        symbol={symbol}
        spells={line.spells}
        groups={line.demand}
        skipped={notOnCurve.names}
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
 * @param props.notOnCurve - the drivers the player skips, and how to change them
 */
export function ManaBaseSourceTargets({
  targets,
  landSources,
  partialSources,
  notOnCurve,
}: {
  readonly targets: ColourSourceTargets;
  readonly landSources: LandSources;
  readonly partialSources: PartialSources;
  readonly notOnCurve: CardsNotOnCurve;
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
              notOnCurve={notOnCurve}
            />
          ))}
        </ul>
      )}
      <NotOnCurveNote
        skipping={targets.colours.some((line) => line.skipped.length > 0)}
        lastChoice={notOnCurve.lastChoice}
      />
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
