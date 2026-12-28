"use client";
/**
 * What the player reads once a card package was applied to their deck.
 *
 * Community context (ui).
 *
 * @module components/deck/CardPackageApplyOutcome
 */
import { useTranslations } from "next-intl";
import { STATUS_TEXT_CLASS, StatusIcon } from "@/components/ui/StatusIcon";
import { cn } from "@/components/ui/utils";
import type { ApplyAnswer } from "@/lib/community/card-package-answers";

/**
 * The apply's outcome line: how many were added and, when the deck changed, how many were not. A
 * partial apply is a warning, by its icon and its colour, not the success of a full one.
 */
export function ApplyOutcomeLine({
  outcome,
}: {
  readonly outcome: ApplyAnswer | null;
}) {
  const t = useTranslations("deck.cardPackages");
  const added = outcome?.addedCount ?? 0;
  const blocked = outcome?.blockedCount ?? 0;
  const message =
    blocked > 0
      ? t("appliedPartly", { added, blocked })
      : t("applied", { added });
  const status = blocked > 0 ? "warn" : "ok";
  // A native <output> is a polite status (Sonar S6819); it stays mounted so the
  // screen reader announces the line when it fills.
  return (
    <output aria-live="polite" aria-atomic="true" className="block text-xs">
      {outcome !== null && (
        <span
          className={cn("flex items-start gap-1.5", STATUS_TEXT_CLASS[status])}
        >
          <StatusIcon status={status} className="mt-0.5" />
          <span>{message}</span>
        </span>
      )}
    </output>
  );
}
