"use client";
/**
 * What a button that loads its dialog on demand cannot show by its look: the
 * load is under way, or it failed. For pages with no room for a window in
 * their first load, where `OnDemandDialog`, which brings one, does not fit.
 *
 * @module ui/OnDemandLoadStatus
 */
import { useTranslations } from "next-intl";
import type { OnDemandState } from "@/lib/async/on-demand-part";
import { cn } from "./utils";

interface OnDemandLoadStatusProps {
  readonly status: OnDemandState<unknown>["status"];
  /** Places the failure line beside the button. */
  readonly className?: string;
}

/** The load, told to a screen reader; its failure, told to everyone. */
export function OnDemandLoadStatus({
  status,
  className,
}: OnDemandLoadStatusProps) {
  const t = useTranslations("common.onDemand");
  if (status === "loading") {
    return <output className="sr-only">{t("loading")}</output>;
  }
  if (status !== "failed") return null;
  return (
    <p
      role="alert"
      className={cn("text-sm text-[var(--text-secondary)]", className)}
    >
      {t("failed")}
    </p>
  );
}
