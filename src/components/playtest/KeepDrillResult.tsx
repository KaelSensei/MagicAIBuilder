"use client";
/**
 * The end of a keep drill: the share of calls that matched the guide, with the hands that could
 * not be scored counted apart (I-07, US-07-120).
 *
 * Playtest (ui). Nothing of a drill is recorded, and the screen says so.
 *
 * @module playtest/KeepDrillResult
 */
import { useFormatter, useTranslations } from "next-intl";
import { takeFocus } from "@/components/playtest/take-focus";
import { Button } from "@/components/ui/Button";
import { drillResult, type DrillScore } from "@/lib/playtest/keep-drill";

interface KeepDrillResultProps {
  readonly score: DrillScore;
  /** Starts another drill from its first hand. */
  readonly onAgain: () => void;
  /** Goes back to the start screen. */
  readonly onLeave: () => void;
}

/** The score of a finished drill, in one sentence and two counts. */
export function KeepDrillResult({
  score,
  onAgain,
  onLeave,
}: KeepDrillResultProps) {
  const t = useTranslations("playtest.keepDrill.score");
  const tDrill = useTranslations("playtest.keepDrill");
  const format = useFormatter();
  const { scored, share } = drillResult(score);

  return (
    <div className="m-auto w-full max-w-md space-y-4">
      <h3 ref={takeFocus} tabIndex={-1} className="font-semibold">
        {t("title")}
      </h3>
      <p>
        {share === null
          ? t("none")
          : t("share", {
              matched: score.matched,
              scored,
              share: format.number(share, {
                style: "percent",
                maximumFractionDigits: 0,
              }),
            })}
      </p>
      <div className="space-y-1 text-sm text-[var(--text-secondary)]">
        <p>{t("judgment", { count: score.judgment })}</p>
        <p>{t("noRule", { count: score.noRule })}</p>
        <p>{t("notRecorded")}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={onAgain}>{t("again")}</Button>
        <Button variant="ghost" onClick={onLeave}>
          {tDrill("leave")}
        </Button>
      </div>
    </div>
  );
}
