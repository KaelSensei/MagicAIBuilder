"use client";
/**
 * One quiet line that leads to the report form, for the pages that have
 * neither the app's header nor a footer (I-52 requirement 2.1).
 *
 * @module components/bug-report/ReportProblemLine
 */
import { useTranslations } from "next-intl";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { ReportProblemLink } from "./ReportProblemLink";

/** @param props.className - where the page puts the line */
export function ReportProblemLine({
  className,
}: {
  readonly className?: string;
}) {
  const t = useTranslations("problemReport");
  return (
    <p className={cn("text-center text-xs", className)}>
      <ReportProblemLink
        className={cn(
          "inline-flex min-h-6 items-center text-[var(--text-secondary)] underline transition-colors hover:text-[var(--text-primary)]",
          TOUCH_MIN_HEIGHT
        )}
      >
        {t("title")}
      </ReportProblemLink>
    </p>
  );
}
