"use client";
/**
 * The figures of a list of a deck in words: its estimated bracket and its legality (I-55 3.1, 6.1).
 *
 * Deck building (ui), shared by the screen of a build, the list of builds and the comparison, so
 * that the three say the same thing. An estimate always reads "estimated", as the main build's
 * does, and no state is told by its colour alone.
 *
 * @module builder/builds/FigureWords
 */
import { useTranslations } from "next-intl";
import { StatusIcon, type Status } from "@/components/ui/StatusIcon";
import type { BracketLevel } from "@/lib/constants/brackets";
import type { LegalityMark } from "@/lib/deck/builds/build-figures";
import type { ComboData } from "@/lib/deck/explain-bracket";
import { FORMAT_CONFIG, type DeckFormat } from "@/lib/deck/formats";
import type { TargetMismatch } from "@/lib/deck/target-mismatch";

const COMBOS_IN_WORDS = {
  found: "found",
  pending: "pending",
  unavailable: "notChecked",
  notLookedUp: "notChecked",
} as const satisfies Record<ComboData["kind"], string>;

/** The estimated bracket, its name, and whether the combos count in it. */
export function EstimateWords({
  estimate,
  combos,
}: {
  readonly estimate: BracketLevel;
  readonly combos: ComboData["kind"];
}) {
  const t = useTranslations("builder.builds.figures.estimate");
  const tName = useTranslations("deck.bracket.name");
  return t(COMBOS_IN_WORDS[combos], {
    level: estimate,
    name: tName(`${estimate}`),
  });
}

/** An icon and the sentence beside it. */
function StatusLine({
  status,
  children,
}: {
  readonly status: Status;
  readonly children: string;
}) {
  return (
    <span className="flex items-start gap-1.5">
      <StatusIcon status={status} className="mt-px" />
      <span className="min-w-0">{children}</span>
    </span>
  );
}

/** That the estimate is above the target (I-55 4.7). */
export function AboveTarget({ estimate, target }: TargetMismatch) {
  const t = useTranslations("deck.bracket");
  return (
    <StatusLine status="warn">
      {t("targetMismatch", { estimate, target })}
    </StatusLine>
  );
}

/** A list's legality in one line. */
export function LegalityWords({
  mark,
  format,
}: {
  readonly mark: LegalityMark;
  readonly format: DeckFormat;
}) {
  const t = useTranslations("deck.cardLegality");
  const tFigures = useTranslations("builder.builds.figures");
  const { label } = FORMAT_CONFIG[format];
  switch (mark.kind) {
    case "legal":
      return (
        <StatusLine status="ok">{t("allLegal", { format: label })}</StatusLine>
      );
    case "illegal":
      return (
        <StatusLine status="error">
          {t("illegal", { count: mark.count, format: label })}
        </StatusLine>
      );
    case "unverified":
      return (
        <StatusLine status="warn">
          {t("unverified", { count: mark.count })}
        </StatusLine>
      );
    case "checking":
      return t("checking");
    case "notRun":
      return <StatusLine status="warn">{tFigures("notChecked")}</StatusLine>;
    case "empty":
      return tFigures("noCards");
    case "unsupported":
      return t("unsupported");
    default: {
      const unknown: never = mark;
      return unknown;
    }
  }
}
