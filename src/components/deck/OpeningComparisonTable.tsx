"use client";
/**
 * Figures of the opening simulation for a deck and one of its saved versions, side by side, with
 * the gap between them and whether the run can vouch for it (I-21 requirements 4.2 and 4.3).
 *
 * Deck analysis (ui). Each verdict is in words, so nothing rests on a colour. A gap the run cannot
 * tell from luck is never written as a difference: it says so, with the games it would take.
 * Not responsible for: which figures share a table (`OpeningComparisonReport`), or the test
 * (`paired-difference.ts`).
 *
 * @module components/deck/OpeningComparisonTable
 */
import { useFormatter, useTranslations } from "next-intl";
import { CHANCE_PERCENT_FORMAT } from "@/lib/deck/chance-percent-format";
import type {
  ComparedFigure,
  FigureComparison,
} from "@/lib/playtest/opening-simulation/compare-openings";
import type { ObservedShare } from "@/lib/playtest/opening-simulation/observed-share";
import type { PairedDifference } from "@/lib/playtest/opening-simulation/paired-difference";
import {
  CAPTION_CLASS,
  FIGURE_CELL,
  QUIET_CELL,
  RANGE_CELL,
} from "./opening-simulation-styles";

/** Above this, the games a gap would need are only said to be more: no player will run them. */
const MOST_GAMES_NAMED = 1_000_000;

/**
 * Figures side by side: this deck, the saved version, and under both what the run says of the gap.
 * The gap has a row of its own because the panel is narrow, on a phone and beside the deck alike.
 */
export function OpeningComparisonTable({
  caption,
  figures,
}: {
  readonly caption: string;
  readonly figures: readonly FigureComparison[];
}) {
  const t = useTranslations("deck.openingSimulation.comparison");
  return (
    <table className="w-full text-xs">
      <caption className={CAPTION_CLASS}>{caption}</caption>
      <thead>
        <tr>
          <th scope="col" className={QUIET_CELL}>
            {t("figureColumn")}
          </th>
          <th scope="col" className={RANGE_CELL}>
            {t("deckColumn")}
          </th>
          <th scope="col" className={RANGE_CELL}>
            {t("versionColumn")}
          </th>
        </tr>
      </thead>
      {figures.map(({ figure, current, version, difference }) => (
        <tbody
          key={keyOf(figure)}
          className="border-t border-[var(--line)] first-of-type:border-t-0"
        >
          <tr>
            <th scope="rowgroup" rowSpan={2} className={QUIET_CELL}>
              <FigureName figure={figure} />
            </th>
            <ShareCell share={current} />
            <ShareCell share={version} />
          </tr>
          <tr>
            <td colSpan={2} className={RANGE_CELL}>
              <Gap difference={difference} />
            </td>
          </tr>
        </tbody>
      ))}
    </table>
  );
}

/** A key that is unique within one table: its rows differ by the hand or by the turn. */
function keyOf(figure: ComparedFigure): number {
  return figure.kind === "kept" ? figure.mulligans : figure.turn;
}

function FigureName({ figure }: { readonly figure: ComparedFigure }) {
  const t = useTranslations("deck.openingSimulation");
  switch (figure.kind) {
    case "kept":
      return figure.mulligans === 0
        ? t("comparison.firstSeven")
        : t("comparison.keptBySize", { size: figure.size });
    case "land-drop":
      return t("landDrops.turn", { turn: figure.turn });
    case "colour":
      return t("comparison.byTurn", { turn: figure.turn });
  }
  const exhaustive: never = figure;
  return exhaustive;
}

/** One list's share, with its own likely range under it. */
function ShareCell({ share }: { readonly share: ObservedShare }) {
  const t = useTranslations("deck.openingSimulation");
  const format = useFormatter();
  const percent = (value: number) =>
    format.number(value, CHANCE_PERCENT_FORMAT);
  return (
    <td className={FIGURE_CELL}>
      <span className="block">{percent(share.share)}</span>
      <span className="block text-[0.6875rem] font-normal text-[var(--text-secondary)]">
        {t("range", { low: percent(share.low), high: percent(share.high) })}
      </span>
    </td>
  );
}

/** The verdict in words with the range of the gap, and the games a gap left open would take. */
function Gap({ difference }: { readonly difference: PairedDifference }) {
  const t = useTranslations("deck.openingSimulation.comparison");
  const format = useFormatter();
  const { gap, low, high, verdict } = difference;
  const points = (value: number) =>
    format.number(value * 100, {
      signDisplay: "exceptZero",
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  const sentence = t(verdict.kind, {
    points: points(gap),
    low: points(low),
    high: points(high),
  });
  if (verdict.kind !== "not-distinguishable") {
    return (
      <span className="font-medium text-[var(--text-primary)]">{sentence}</span>
    );
  }
  return (
    <>
      <span className="block">{sentence}</span>
      {verdict.gamesNeeded !== null && (
        <span className="block text-[0.6875rem]">
          <GamesNeeded games={verdict.gamesNeeded} />
        </span>
      )}
    </>
  );
}

/** The games a real gap of this size would take, to two figures: the estimate is no better. */
function GamesNeeded({ games }: { readonly games: number }) {
  const t = useTranslations("deck.openingSimulation.comparison");
  const format = useFormatter();
  return games > MOST_GAMES_NAMED
    ? t("gamesNeededMany", { games: MOST_GAMES_NAMED })
    : t("gamesNeeded", {
        games: format.number(games, { maximumSignificantDigits: 2 }),
      });
}
