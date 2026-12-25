"use client";
/**
 * "Try again" beside a row whose figures could not be read (I-106 AC-106-02).
 *
 * @module precon/PreconRowRetry
 */
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import type { ComparisonRowKind } from "@/lib/deck/precon-comparison";

interface PreconRowRetryProps {
  readonly row: ComparisonRowKind;
  readonly isLoading: boolean;
  readonly onRetry: () => void;
}

/** The button stays pressable by name while it loads, so keyboard focus is not lost. */
export function PreconRowRetry({
  row,
  isLoading,
  onRetry,
}: PreconRowRetryProps) {
  const t = useTranslations("precon.comparison");
  return (
    <Button
      variant="secondary"
      aria-disabled={isLoading}
      aria-label={t("retryRow", { row: t(`row.${row}`) })}
      onClick={isLoading ? undefined : onRetry}
      className={cn("mt-1 px-2.5 py-1.5", TOUCH_MIN_HEIGHT)}
    >
      {t(isLoading ? "retrying" : "retry")}
    </Button>
  );
}
