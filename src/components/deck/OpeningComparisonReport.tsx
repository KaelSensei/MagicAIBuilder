"use client";
/**
 * What the opening simulation found of a deck beside one of its saved versions: the verdict in one
 * sentence, then every figure for both lists (I-21 requirements 4.2 and 4.3).
 *
 * Deck analysis (ui). Not responsible for: a table of figures (`OpeningComparisonTable`), or the
 * figures and the test (`lib/playtest/opening-simulation/`).
 *
 * @module components/deck/OpeningComparisonReport
 */
import type { ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import type { PipColor } from "@/lib/deck/mana-alignment";
import type { FigureComparison } from "@/lib/playtest/opening-simulation/compare-openings";
import { isSameLibrary } from "@/lib/playtest/opening-simulation/simulated-library";
import { OpeningComparisonTable } from "./OpeningComparisonTable";
import type { ComparisonResult } from "./use-opening-simulation";

const NOTE_CLASS = "text-xs leading-snug text-[var(--text-secondary)]";

/** The verdict on the whole comparison, then the figures behind it. */
export function OpeningComparisonReport({
  result,
}: {
  readonly result: ComparisonResult;
}) {
  const t = useTranslations("deck.openingSimulation.comparison");
  const { figures, coloursOfOneList } = result.report;
  if (isSameLibrary(result.library, result.version)) {
    return <Verdict>{t("sameList", { name: result.versionName })}</Verdict>;
  }
  const told = figures.filter(
    ({ difference }) => difference.verdict.kind !== "not-distinguishable"
  ).length;
  return (
    <div className="space-y-4">
      <Verdict>
        {t("summary", {
          count: told,
          total: figures.length,
          name: result.versionName,
        })}
      </Verdict>
      <OpeningComparisonTable
        caption={t("hands")}
        figures={figures.filter(({ figure }) => figure.kind === "kept")}
      />
      <OpeningComparisonTable
        caption={t("landDrops")}
        figures={figures.filter(({ figure }) => figure.kind === "land-drop")}
      />
      <ColourTables figures={figures} />
      {coloursOfOneList.length > 0 && (
        <ColoursOfOneList colours={coloursOfOneList} />
      )}
      <p className={NOTE_CLASS}>{t("note", { games: result.report.games })}</p>
    </div>
  );
}

/** The one sentence to read first. */
function Verdict({ children }: { readonly children: ReactNode }) {
  return (
    <p className="text-sm font-medium text-[var(--text-primary)]">{children}</p>
  );
}

/** One table per colour both lists ask for. */
function ColourTables({
  figures,
}: {
  readonly figures: readonly FigureComparison[];
}) {
  const t = useTranslations("deck");
  const byColour = new Map<PipColor, FigureComparison[]>();
  for (const comparison of figures) {
    if (comparison.figure.kind !== "colour") continue;
    const { colour } = comparison.figure;
    byColour.set(colour, [...(byColour.get(colour) ?? []), comparison]);
  }
  return [...byColour].map(([colour, ofColour]) => (
    <OpeningComparisonTable
      key={colour}
      caption={t("openingSimulation.comparison.colour", {
        colour: t(`stats.color.${colour}`),
      })}
      figures={ofColour}
    />
  ));
}

/** The colours that cannot be compared, named. */
function ColoursOfOneList({
  colours,
}: {
  readonly colours: readonly PipColor[];
}) {
  const t = useTranslations("deck");
  const format = useFormatter();
  return (
    <p className={NOTE_CLASS}>
      {t("openingSimulation.comparison.oneListOnly", {
        colours: format.list(
          colours.map((colour) => t(`stats.color.${colour}`)),
          { type: "conjunction" }
        ),
      })}
    </p>
  );
}
