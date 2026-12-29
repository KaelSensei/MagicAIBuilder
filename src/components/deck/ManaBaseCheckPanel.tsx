"use client";
/**
 * The Mana base check section of the Stats panel (I-58 slice 3): the deck's land count, Karsten's
 * formula with the deck's numbers in it, the reference lines, and each colour's source target
 * with the spell that drives it (`ManaBaseSourceTargets`), each figure naming its source.
 * Outside Commander it says, in one line, that the check models Commander only (1.1).
 *
 * Read-only: it changes nothing in the deck. Its one choice, the drivers the player skips as not
 * needed on curve (3.3), lives in the panel (`useCardsNotOnCurve`). It renders
 * `buildManaBaseCheck`'s model (`lib/deck/mana-base-check.ts`) and works out only the colours'
 * targets and sources from it (`checkColours`), which keeps them in this on-demand chunk and out
 * of the builder's first load; it shows no probability and no score.
 *
 * @module components/deck/ManaBaseCheckPanel
 */
import { useId, useMemo } from "react";
import { useFormatter, useTranslations } from "next-intl";

import { StatTip } from "@/components/help/StatTip";
import { cn } from "@/components/ui/utils";
import { AVERAGE_MANA_VALUE_FORMAT } from "@/lib/deck/average-mana-value";
import { checkColours } from "@/lib/deck/colour-check";
import type {
  CommanderManaBaseCheck,
  FormulaLine,
  LandCount,
  ManaBaseCheck,
  SpellThatCanBeALandLine,
} from "@/lib/deck/mana-base-check";
import { LAND_FORMULA, mdfcWeights } from "@/lib/deck/mana-base-tables";

import {
  FigureRow,
  LANDS_FORMAT,
  ManaBaseReferences,
  NOTE_CLASS,
  SourceLink,
} from "./ManaBaseReferences";
import {
  MANA_BASE_CHECK_FRAME,
  MANA_BASE_CHECK_TITLE,
} from "./mana-base-check-layout";
import { ManaBaseSourceTargets } from "./ManaBaseSourceTargets";
import { useCardsNotOnCurve } from "./use-cards-not-on-curve";

/** The message key of each rarity a spell that can be a land is weighed at. */
const RARITY_KEY: Readonly<
  Record<SpellThatCanBeALandLine["rarity"], "mythic" | "nonMythic" | "unknown">
> = { mythic: "mythic", "non-mythic": "nonMythic", unknown: "unknown" };

/** The 99's lands, each spell that can be a land with its weight, and the rule that counts them. */
function LandCountRows({ landCount }: { readonly landCount: LandCount }) {
  const t = useTranslations("deck.manaBaseCheck.lands");
  const format = useFormatter();
  const weight = (share: number) => format.number(share, LANDS_FORMAT);
  const lines = landCount.spellsThatCanBeLands;
  return (
    <div>
      <FigureRow label={t("label")} value={weight(landCount.total)} />
      <p className={NOTE_CLASS}>
        {t("breakdown", { lands: landCount.lands, spells: lines.length })}
      </p>
      <ul className={NOTE_CLASS}>
        {lines.map((line) => (
          <li key={line.name}>
            {t("line", {
              name: line.name,
              copies: line.copies,
              weight: weight(line.landShare),
              rarity: t(`rarity.${RARITY_KEY[line.rarity]}`),
            })}
          </li>
        ))}
      </ul>
      {lines.some((line) => line.rarity === "unknown") && (
        <p className={NOTE_CLASS}>
          {t("rarityNote", {
            nonMythic: weight(mdfcWeights("non-mythic").land),
            mythic: weight(mdfcWeights("mythic").land),
          })}
        </p>
      )}
      <SourceLink source="landCount" />
    </div>
  );
}

/** Karsten's formula with the deck's numbers, what each number reads, and the source. */
function FormulaRows({ formula }: { readonly formula: FormulaLine }) {
  const t = useTranslations("deck.manaBaseCheck.formula");
  const format = useFormatter();
  const number = (value: number) => format.number(value, LANDS_FORMAT);
  const average = format.number(
    formula.averageManaValue,
    AVERAGE_MANA_VALUE_FORMAT
  );
  const { count, names } = formula.cheapRampAndDraw;
  const { target } = formula;
  return (
    <div className="mt-2">
      <FigureRow
        label={t("label")}
        value={target.kind === "known" ? number(target.lands) : t("noAnswer")}
      />
      <p className={NOTE_CLASS}>
        {target.kind === "known"
          ? t("withNumbers", {
              intercept: number(LAND_FORMULA.intercept),
              perAverage: number(LAND_FORMULA.perAverageManaValue),
              average,
              perCheap: number(-LAND_FORMULA.perCheapRampOrDraw),
              cheap: count,
              target: number(target.lands),
            })
          : t("noAnswerNote")}
      </p>
      <p className={NOTE_CLASS}>{t("average", { average })}</p>
      <p className={NOTE_CLASS}>{t("cheap", { count })}</p>
      {names.length > 0 && (
        <p className={NOTE_CLASS}>
          {t("cheapCards", {
            names: format.list(names, { type: "conjunction" }),
          })}
        </p>
      )}
      <SourceLink source="landCount" />
    </div>
  );
}

/** The check of a Commander deck. */
function CommanderCheck({ check }: { readonly check: CommanderManaBaseCheck }) {
  const t = useTranslations("deck.manaBaseCheck");
  const { coloursInput } = check;
  const notOnCurve = useCardsNotOnCurve();
  // Worked out here, in the panel's on-demand chunk, not in the builder's first load
  const { targets, landSources, partialSources } = useMemo(
    () => checkColours(coloursInput, notOnCurve.names),
    [coloursInput, notOnCurve.names]
  );
  return (
    <>
      <LandCountRows landCount={check.landCount} />
      <FormulaRows formula={check.formula} />
      <ManaBaseReferences
        references={check.references}
        cedhCaveat={check.cedhCaveat}
      />
      <ManaBaseSourceTargets
        targets={targets}
        landSources={landSources}
        partialSources={partialSources}
        notOnCurve={notOnCurve}
      />
      <p className={`mt-2 ${NOTE_CLASS} opacity-70`}>{t("readOnly")}</p>
    </>
  );
}

/**
 * The Mana base check section: the check of a Commander deck, or one line for another format.
 *
 * @param props.check - the model `buildManaBaseCheck` returned for the deck
 */
export function ManaBaseCheckPanel({
  check,
}: {
  readonly check: ManaBaseCheck;
}) {
  const t = useTranslations("deck.manaBaseCheck");
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={MANA_BASE_CHECK_FRAME}>
      <div className="mb-2 flex items-center gap-1">
        <h3 id={titleId} className={cn(MANA_BASE_CHECK_TITLE, "mb-0")}>
          {t("title")}
        </h3>
        <StatTip stat="mana-base" term={t("title")} />
      </div>
      {check.kind === "commander" ? (
        <CommanderCheck check={check} />
      ) : (
        <p className="text-xs text-[var(--text-secondary)]">
          {t("notModelled")}
        </p>
      )}
    </section>
  );
}
