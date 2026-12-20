"use client";
/**
 * A colour's land sources now in the Mana base check, beside its target (I-58 requirements 3.5
 * and 3.6): how many lands make the colour, the tapped ones that count from turn 2, and, for a
 * one-mana driver, the lands that can pay on turn 1 and alone count for it. Beside it, the lands
 * that cannot be the first land, under their class (3.8).
 *
 * Renders `countColourLandSources` and `sourcesForDriver` (`lib/deck/colour-land-sources.ts`);
 * it computes nothing.
 *
 * @module components/deck/ManaBaseLandSourcesNow
 */
import { useFormatter, useTranslations } from "next-intl";

import {
  sourcesForDriver,
  type ColourLandSources,
  type NotFirstLands,
} from "@/lib/deck/colour-land-sources";
import type { FirstLandBlocker } from "@/lib/deck/first-land";

import { NOTE_CLASS } from "./ManaBaseReferences";

/** The sentence of each class of land that cannot be the first land. */
const NOT_FIRST_KEY = {
  "returns-a-land": "returnsALand",
  "sacrifices-a-land": "sacrificesALand",
  "pays-to-stay": "paysToStay",
} as const satisfies Readonly<Record<FirstLandBlocker, string>>;

/** The colour's full land sources now, and the lands among them that enter tapped (3.5, 3.6). */
function LandSourcesNow({
  now,
  symbol,
}: {
  readonly now: ColourLandSources;
  readonly symbol: string;
}) {
  const t = useTranslations("deck.manaBaseCheck.sourceTargets");
  const format = useFormatter();
  const text =
    now.tapped === 0
      ? t("now", { lands: now.lands, symbol })
      : t("nowTapped", {
          lands: now.lands,
          symbol,
          tapped: now.tapped,
          names: format.list(now.tappedNames, { type: "conjunction" }),
        });
  return <p className="text-xs text-[var(--text-primary)]">{text}</p>;
}

/** For a one-mana driver: only the lands that can pay on turn 1 count for it (3.6, 3.8). */
function TurnOneOnlyNote({
  now,
  driver,
  manaValue,
}: {
  readonly now: ColourLandSources;
  readonly driver: string;
  readonly manaValue: number;
}) {
  const t = useTranslations("deck.manaBaseCheck.sourceTargets");
  const counted = sourcesForDriver(now, manaValue);
  if (counted.kind === "all" || counted.turnOne === counted.lands) return null;
  return (
    <p className={NOTE_CLASS}>
      {t("turnOneOnly", {
        driver,
        turnOne: counted.turnOne,
        lands: counted.lands,
      })}
    </p>
  );
}

/**
 * The colour's land sources now and, when its driver costs one mana and some lands cannot pay on
 * turn 1, the lands that alone count for it (3.5, 3.6, 3.8).
 *
 * @param props.now - the colour's land sources from `countColourLandSources`
 * @param props.symbol - the colour's mana symbol, such as "{U}"
 * @param props.driver - the name of the spell that sets the colour's target
 * @param props.driverManaValue - that spell's mana value
 */
export function ManaBaseLandSourcesNow({
  now,
  symbol,
  driver,
  driverManaValue,
}: {
  readonly now: ColourLandSources;
  readonly symbol: string;
  readonly driver: string;
  readonly driverManaValue: number;
}) {
  return (
    <>
      <LandSourcesNow now={now} symbol={symbol} />
      <TurnOneOnlyNote now={now} driver={driver} manaValue={driverManaValue} />
    </>
  );
}

/**
 * The lands that cannot be the first land, one sentence per class: what each needs that an empty
 * battlefield does not have (3.8).
 *
 * @param props.notFirst - the classes from `countColourLandSources`; nothing renders without one
 */
export function ManaBaseNotFirstLands({
  notFirst,
}: {
  readonly notFirst: readonly NotFirstLands[];
}) {
  const t = useTranslations("deck.manaBaseCheck.sourceTargets.notFirst");
  const format = useFormatter();
  return notFirst.map(({ blocker, names }) => (
    <p key={blocker} className={NOTE_CLASS}>
      {t(NOT_FIRST_KEY[blocker], {
        count: names.length,
        names: format.list(names, { type: "conjunction" }),
      })}
    </p>
  ));
}
