"use client";

import { useMemo } from "react";
import { CircleGauge } from "lucide-react";
import { useTranslations } from "next-intl";
import type { DeckCard } from "@/lib/deck/types";
import {
  analyzeOpeningHand,
  type OpeningHandLandStatus,
} from "@/lib/playtest/opening-hand-evidence";
import {
  STATUS_TEXT_CLASS,
  StatusIcon,
  type Status,
} from "@/components/ui/StatusIcon";
import {
  OpeningHandKeepAdvice,
  type KeepRulesContext,
} from "@/components/playtest/OpeningHandKeepAdvice";

interface OpeningHandEvidenceProps {
  readonly hand: readonly DeckCard[];
  /**
   * Set when the guide's keep rules apply (Commander): the stage-aware keep
   * advice then replaces the land-only verdict.
   */
  readonly keepRules?: KeepRulesContext;
}

/** How each land count stands: too few or too many lands is a warning. */
const LAND_STATUS: Readonly<Record<OpeningHandLandStatus, Status>> = {
  "land-light": "warn",
  balanced: "ok",
  "land-heavy": "warn",
};

/**
 * Shows opening-hand evidence while a mulligan is still useful: the guide's
 * keep advice for Commander, the land balance otherwise, and missing colors.
 *
 * @param props - current opening hand, and the keep-rule context when it applies
 * @returns a compact evidence row with an actionable verdict
 */
export function OpeningHandEvidence({ hand, keepRules }: OpeningHandEvidenceProps) {
  const t = useTranslations("builder.playtestEvidence.openingHand");
  const evidence = useMemo(() => analyzeOpeningHand(hand), [hand]);
  const colors = evidence.missingColors.map((color) => t(`colors.${color}`)).join(", ");
  const landStatus = evidence.isDead ? "warn" : LAND_STATUS[evidence.landStatus];
  const warning = evidence.isDead
    ? t("deadHand")
    : t(`status.${evidence.landStatus}`);

  return (
    <div
      className="rounded-lg border border-[var(--line)] bg-[var(--surface-hover)] px-3 py-2"
      aria-live="polite"
    >
      <div className="flex items-start gap-2">
        {keepRules ? (
          // The keep advice below carries the verdict's own icon.
          <CircleGauge
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-secondary)]"
            aria-hidden="true"
          />
        ) : (
          <StatusIcon status={landStatus} className="mt-0.5 h-4 w-4" />
        )}
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--text-primary)]">
            {t("landCount", { count: evidence.landCount })}
          </p>
          {keepRules ? (
            <>
              <OpeningHandKeepAdvice hand={hand} context={keepRules} />
              {evidence.isDead && <p className="text-xs text-[var(--tone-warning)]">{t("deadHand")}</p>}
            </>
          ) : (
            <p className={`text-xs ${STATUS_TEXT_CLASS[landStatus]}`}>{warning}</p>
          )}
          {evidence.missingColors.length > 0 && (
            <p className="text-xs text-[var(--tone-warning)]">{t("missingColors", { colors })}</p>
          )}
        </div>
      </div>
    </div>
  );
}
