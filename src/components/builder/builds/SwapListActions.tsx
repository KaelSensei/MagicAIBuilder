"use client";
/**
 * The two ways out of a comparison: copy the swap list as text, download it as CSV (I-55 3.7).
 *
 * Deck building (ui), loaded with `CompareBuildsDialog` and `SwapKitDialog`.
 *
 * @module builder/builds/SwapListActions
 */
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import type { ListDifference } from "@/lib/deck/builds/build-difference";
import { swapListCsv, swapListText } from "@/lib/deck/builds/swap-list";
import { TextAndCsvActions } from "./TextAndCsvActions";

/** Props of {@link SwapListActions}. */
export interface SwapListActionsProps {
  /** Null while the lists are read: the buttons keep their place, and do nothing. */
  readonly difference: ListDifference | null;
  /** The CSV's name, without its extension. */
  readonly fileName: string;
}

/** The two buttons for the swap list. */
export function SwapListActions({
  difference,
  fileName,
}: SwapListActionsProps) {
  const t = useTranslations("builder.builds.compare");
  const [text, csv] = useMemo(
    () =>
      difference && difference.rows.length > 0
        ? [swapListText(difference), swapListCsv(difference)]
        : ["", null],
    [difference]
  );
  return (
    <TextAndCsvActions
      text={text}
      csv={csv}
      copyLabel={t("copy")}
      fileName={fileName}
    />
  );
}
