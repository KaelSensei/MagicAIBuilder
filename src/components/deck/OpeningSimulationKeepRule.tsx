"use client";
/**
 * The keep rule of the opening simulation in plain words, as items of its list of assumptions:
 * which hands are kept, and where the rule comes from (I-21 requirements 3.1, 3.2 and 3.5).
 *
 * Deck analysis (ui). A bracket's rule is shown as the lands it keeps a hand with, asked of the
 * rule itself (`keptLandCounts`), so the table cannot drift from the games.
 * Not responsible for: the rules (`keep-policy.ts`, `keep-rules.ts`).
 *
 * @module components/deck/OpeningSimulationKeepRule
 */
import { useFormatter, useTranslations } from "next-intl";
import {
  CHEAP_RAMP_MAX_MANA_VALUE,
  type KeepBracket,
} from "@/lib/playtest/keep-rules";
import {
  keptLandCounts,
  KEPT_LANDS,
  SMALLEST_HAND,
  UNCOVERED_HAND_LANDS,
  type KeepPolicy,
} from "@/lib/playtest/opening-simulation/keep-policy";

interface KeepRuleProps {
  readonly policy: KeepPolicy;
  /** Whether the first mulligan is free (CR 103.5c), which gives a second hand of seven */
  readonly firstMulliganFree: boolean;
}

/** The items that state the policy; to be placed in a list. */
export function OpeningSimulationKeepRule({
  policy,
  firstMulliganFree,
}: KeepRuleProps) {
  const t = useTranslations("deck.openingSimulation.assumptions");
  if (policy === "lands") {
    return <li>{t("policy", { ...KEPT_LANDS, smallest: SMALLEST_HAND })}</li>;
  }
  return (
    <>
      <li>
        {t("bracketPolicy", {
          bracket: policy,
          manaValue: CHEAP_RAMP_MAX_MANA_VALUE,
        })}
        <KeptLandsTable
          bracket={policy}
          firstMulliganFree={firstMulliganFree}
        />
      </li>
      <li>
        {t("bracketOtherHands", {
          ...UNCOVERED_HAND_LANDS,
          smallest: SMALLEST_HAND,
        })}
      </li>
      <li>{t("bracketSource", { bracket: policy })}</li>
    </>
  );
}

/** The guide's classes of cheap ramp: none, one, two or more. */
const RAMP_CLASSES = [
  { cheapRamp: 0, nameKey: "none" },
  { cheapRamp: 1, nameKey: "one" },
  { cheapRamp: 2, nameKey: "more" },
] as const;

const CELL_CLASS = "py-0.5 pr-2 text-left align-top font-normal";

/** For each amount of cheap ramp, the lands that make a seven a keep; the free seven's beside it. */
function KeptLandsTable({
  bracket,
  firstMulliganFree,
}: {
  readonly bracket: KeepBracket;
  readonly firstMulliganFree: boolean;
}) {
  const t = useTranslations("deck.openingSimulation.keptLands");
  const format = useFormatter();
  const sevens = [
    { mulliganCount: 0, title: t("first") },
    ...(firstMulliganFree ? [{ mulliganCount: 1, title: t("free") }] : []),
  ];
  const landsText = (cheapRamp: number, mulliganCount: number) => {
    const lands = keptLandCounts(bracket, cheapRamp, {
      mulliganCount,
      firstMulliganFree,
    });
    return lands.length === 0
      ? t("never")
      : format.list(lands.map(String), { type: "disjunction" });
  };
  return (
    <table className="my-1 w-full">
      <caption className="text-left font-medium text-[var(--text-primary)]">
        {t("caption")}
      </caption>
      <thead>
        <tr>
          <th scope="col" className={CELL_CLASS}>
            {t("rampColumn")}
          </th>
          {sevens.map(({ mulliganCount, title }) => (
            <th key={mulliganCount} scope="col" className={CELL_CLASS}>
              {title}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-[var(--line)]">
        {RAMP_CLASSES.map(({ cheapRamp, nameKey }) => (
          <tr key={cheapRamp}>
            <th scope="row" className={CELL_CLASS}>
              {t(nameKey)}
            </th>
            {sevens.map(({ mulliganCount }) => (
              <td
                key={mulliganCount}
                className={`${CELL_CLASS} text-[var(--text-primary)]`}
              >
                {landsText(cheapRamp, mulliganCount)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
