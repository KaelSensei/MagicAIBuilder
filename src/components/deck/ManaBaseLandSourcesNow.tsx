"use client";
/**
 * A colour's land sources now in the Mana base check, beside its target (I-58 requirements 3.5
 * and 3.6): how many lands make the colour, the tapped ones that count from turn 2, and, for a
 * one-mana driver, the untapped lands that alone count for it.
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
} from "@/lib/deck/colour-land-sources";

import { NOTE_CLASS } from "./ManaBaseReferences";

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

/** For a one-mana driver with tapped lands: only the untapped ones count for it (3.6). */
function UntappedOnlyNote({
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
  if (counted.kind === "all" || counted.untapped === counted.lands) return null;
  return (
    <p className={NOTE_CLASS}>
      {t("untappedOnly", {
        driver,
        untapped: counted.untapped,
        lands: counted.lands,
      })}
    </p>
  );
}

/**
 * The colour's land sources now and, when its driver costs one mana and some lands enter tapped,
 * the untapped lands that alone count for it (3.5, 3.6).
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
      <UntappedOnlyNote now={now} driver={driver} manaValue={driverManaValue} />
    </>
  );
}
