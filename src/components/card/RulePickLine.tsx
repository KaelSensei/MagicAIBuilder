"use client";
/**
 * Says which printing the player's rule picks, above the printings: its mark may be far down a list
 * of hundreds (I-57 slice 12).
 *
 * Card catalog (ui). The live region is there from the start, so a screen reader hears the pick when
 * it arrives. Without a pick nothing shows (D-46).
 *
 * @module components/card/RulePickLine
 */
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import type { RulePick } from "@/hooks/useRulePick";
import { usePrintingLabels } from "./use-printing-label";

interface RulePickLineProps {
  readonly pick: RulePick | null;
  /** Goes to the marked printing; left out while the list does not show it. */
  readonly onShow?: () => void;
}

/** One sentence, and the way to the printing it names. */
export function RulePickLine({ pick, onShow }: RulePickLineProps) {
  const t = useTranslations("card.printing");
  const labels = usePrintingLabels();
  return (
    <div className="flex flex-wrap items-center gap-x-2 text-xs text-(--text-secondary)">
      <output className="min-w-0 break-words">
        {pick &&
          t(pick.isFallback ? "rulePicksFallback" : "rulePicks", {
            printing: labels.long(pick.printing),
          })}
      </output>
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
