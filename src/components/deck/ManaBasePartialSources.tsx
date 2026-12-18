"use client";
/**
 * A colour's partial sources in the Mana base check, beside its land sources (I-58 requirement
 * 3.5): one line per kind with its copies and Karsten's weight, why a kind does not count for the
 * driver when it does not, and the colour's sources now.
 *
 * Renders `countColourPartialSources` (`lib/deck/colour-partial-sources.ts`); it computes nothing.
 *
 * @module components/deck/ManaBasePartialSources
 */
import { useFormatter, useTranslations } from "next-intl";

import type {
  ColourPartialSources,
  PartialSourceLine,
} from "@/lib/deck/colour-partial-sources";

import { NOTE_CLASS } from "./ManaBaseReferences";

/**
 * The colour's partial-source lines and its sources now, or nothing when it has no partial
 * source.
 *
 * @param props.partial - the colour's partial sources
 * @param props.symbol - the colour's mana symbol, such as "{G}"
 * @param props.driver - the name of the spell that sets the colour's target
 * @param props.driverManaValue - that spell's mana value
 */
export function ManaBasePartialSources({
  partial,
  symbol,
  driver,
  driverManaValue,
}: {
  readonly partial: ColourPartialSources;
  readonly symbol: string;
  readonly driver: string;
  readonly driverManaValue: number;
}) {
  const t = useTranslations("deck.manaBaseCheck.sourceTargets.partial");
  const format = useFormatter();
  const textOf = (line: PartialSourceLine): string => {
    const values = {
      label: t(`kind.${line.kind}`),
      copies: line.copies,
      weight: format.number(line.weight),
      names: format.list(line.names, { type: "conjunction" }),
      driver,
    };
    const { status } = line;
    switch (status.kind) {
      case "counted":
        return t("counted", {
          ...values,
          sources: format.number(status.sources),
        });
      case "untapped-only":
        return t("untappedOnly", {
          ...values,
          untapped: status.untapped,
          sources: format.number(status.sources),
        });
      case "not-counted":
        return status.reason === "one-mana-driver"
          ? t("oneManaDriver", values)
          : t("manaValue3OrMore", { ...values, manaValue: driverManaValue });
    }
    const exhaustive: never = status;
    return exhaustive;
  };
  // Without partial lines the sources now are the land figure already shown above (3.5)
  if (partial.lines.length === 0) return null;
  return (
    <>
      <ul className={NOTE_CLASS}>
        {partial.lines.map((line) => (
          <li key={line.kind}>{textOf(line)}</li>
        ))}
      </ul>
      <p className="text-xs text-[var(--text-primary)]">
        {t("total", { symbol, total: format.number(partial.total) })}
      </p>
    </>
  );
}
