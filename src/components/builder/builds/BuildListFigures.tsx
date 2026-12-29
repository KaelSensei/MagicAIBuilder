"use client";
/**
 * The bracket, the legality and the target of one build, in the list of a deck's builds (I-55 3.1).
 *
 * Deck building (ui), loaded with `BuildsDialog`. Each build has the room of its lines from the
 * start, so that the list does not move when they come.
 *
 * @module builder/builds/BuildListFigures
 */
import { useTranslations } from "next-intl";
import { cn } from "@/components/ui/utils";
import { parseBracketLevel } from "@/lib/constants/brackets";
import type { BuildBrackets } from "@/lib/db/deck-build-api";
import type { DeckFormat } from "@/lib/deck/formats";
import { targetMismatch } from "@/lib/deck/target-mismatch";
import { AboveTarget, EstimateWords, LegalityWords } from "./FigureWords";
import type { ListFigures } from "./use-list-figures";

/** Props of {@link BuildListFigures}. */
export interface BuildListFiguresProps {
  readonly brackets: BuildBrackets;
  readonly format: DeckFormat;
  /** Undefined until the build's cards are read. */
  readonly figures: ListFigures | undefined;
}

/** The lines. */
export function BuildListFigures({
  brackets,
  format,
  figures,
}: BuildListFiguresProps) {
  const t = useTranslations("builder.builds.figures");
  const manual = parseBracketLevel(brackets.manualBracket);
  const target = parseBracketLevel(brackets.targetBracket);
  const assessment = figures?.assessment;
  const mismatch = assessment && targetMismatch(assessment.estimate, target);
  return (
    <div
      className={cn(
        "basis-full space-y-0.5 text-xs text-[var(--text-secondary)]",
        target ? "min-h-20 sm:min-h-14" : "min-h-13 sm:min-h-9"
      )}
    >
      {manual && <p>{t("setByYou", { level: manual })}</p>}
      {assessment && figures && (
        <p>
          <EstimateWords
            estimate={assessment.estimate}
            combos={figures.combos}
          />
        </p>
      )}
      {mismatch && (
        <p>
          <AboveTarget {...mismatch} />
        </p>
      )}
      {assessment && target && !mismatch && (
        <p>{t("target", { level: target })}</p>
      )}
      {figures && (
        <p>
          <LegalityWords mark={figures.legality} format={format} />
        </p>
      )}
    </div>
  );
}
