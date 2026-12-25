"use client";
/**
 * What the combo panel shows for a lookup that failed. It claims nothing about
 * the deck's combos, and offers to look them up once more.
 *
 * The UI of the combos context, rendered by `CombosPanel`. A chunk of the
 * lookup's code that did not load ends here too (I-71 slice 7).
 *
 * @module combos/ui/ComboLookupFailed
 */
import { useTranslations } from "next-intl";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface ComboLookupFailedProps {
  /** Runs the lookup again; no Try again button without it. */
  readonly onRetry?: () => void;
}

/** The unavailable notice, announced politely, above its Try again. */
export function ComboLookupFailed({ onRetry }: ComboLookupFailedProps) {
  const t = useTranslations();
  return (
    <div className="space-y-2">
      <output className="block text-xs text-[var(--text-secondary)] italic">
        {t("deck.combos.unavailable")}
      </output>
      {onRetry && (
        <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          {t("common.onDemand.retry")}
        </Button>
      )}
    </div>
  );
}
