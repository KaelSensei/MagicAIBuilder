"use client";
/**
 * What a part loaded on demand shows in its place when its code could not
 * load (I-71 slice 7): one short line, announced as an alert as
 * `NaturalLanguageSearchBoundary`'s is, and a Try again that loads the code
 * again. The rest of the page stays usable.
 *
 * @module ui/OnDemandFailure
 */
import { useTranslations } from "next-intl";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";

/** The failure line and its Try again button. */
export function OnDemandFailure({
  onRetry,
}: {
  /** Loads the part's code again. */
  readonly onRetry: () => void;
}) {
  const t = useTranslations("common.onDemand");
  return (
    <div className="space-y-3">
      <p role="alert" className="text-sm text-[var(--text-secondary)]">
        {t("failed")}
      </p>
      <Button type="button" variant="secondary" onClick={onRetry}>
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        {t("retry")}
      </Button>
    </div>
  );
}
