"use client";
/**
 * Says which printing the player pinned, or which one their rule picks, above the printings: its
 * mark may be far down a list of hundreds (I-57 slices 11 and 12). It also says what the last press
 * on a pin came to.
 *
 * Card catalog (ui). The live region is there from the start, so a screen reader hears the pick when
 * it arrives. Without a pick nothing shows (D-46).
 *
 * @module components/card/RulePickLine
 */
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import type { PinNews } from "@/hooks/usePrintingPin";
import type { CardPick, RulePick } from "@/hooks/useRulePick";
import { usePrintingLabels } from "./use-printing-label";

/** The sentence of a pick. */
const wordsOf = ({ isPinned, isFallback }: RulePick) => {
  if (isPinned) return "youPinned";
  return isFallback ? "rulePicksFallback" : "rulePicks";
};

interface RulePickLineProps extends CardPick {
  /** What the last press on a pin came to. */
  readonly news: PinNews | null;
  /** Goes to the marked printing; left out while the list does not show it. */
  readonly onShow?: () => void;
}

/** The sentences, and the way to the printing they name. */
export function RulePickLine({
  pick,
  isPinLost,
  news,
  onShow,
}: RulePickLineProps) {
  const t = useTranslations("card.printing");
  const labels = usePrintingLabels();
  return (
    <div className="flex flex-wrap items-center gap-x-2 text-xs text-(--text-secondary)">
      <output className="min-w-0 break-words">
        {news?.kind === "saving" && `${t("pinSaving")} `}
        {news?.kind === "unpinned" &&
          `${t("noLongerPinned", { printing: labels.long(news.printing) })} `}
        {isPinLost && `${t("pinLost")} `}
        {pick && t(wordsOf(pick), { printing: labels.long(pick.printing) })}
      </output>
      {news?.kind === "refused" && (
        <ErrorLine className="basis-full">
          {t(`pinRefused.${news.why}`)}
        </ErrorLine>
      )}
      {pick && onShow && (
        <Button
          variant="ghost"
          className="px-2 py-1 text-xs underline"
          onClick={onShow}
        >
          {t("showRulePick")}
        </Button>
      )}
    </div>
  );
}
