"use client";
/**
 * The info button of a registered statistic (I-64 requirement 4.3). Put it
 * beside the figure's label, never inside a heading or another button.
 *
 * Site context, ui.
 *
 * @module components/help/StatTip
 */
import { useTranslations } from "next-intl";
import type { TipStatId } from "@/lib/help/stat-registry";
import { HelpTip } from "./HelpTip";

interface StatTipProps {
  readonly stat: TipStatId;
  /** The figure's label as the page shows it: the button is "About {term}". */
  readonly term: string;
}

/** "About {term}", which opens the statistic's definition. */
export function StatTip({ stat, term }: StatTipProps) {
  const t = useTranslations("common.helpTip");
  return <HelpTip label={t("about", { term })} explains={{ stat }} />;
}
