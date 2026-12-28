"use client";
/**
 * The two ways out of a comparison: copy the swap list as text, download it as CSV (I-55 3.7).
 *
 * Deck building (ui), loaded with `CompareBuildsDialog`. A copy the browser refuses leaves the text
 * in a field to copy by hand.
 *
 * @module builder/builds/SwapListActions
 */
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { Check, Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CopyByHand } from "@/components/ui/CopyByHand";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import type { ListDifference } from "@/lib/deck/builds/build-difference";
import { swapListCsv, swapListText } from "@/lib/deck/builds/swap-list";
import { downloadTextFile } from "@/lib/download-text-file";
import { fileStem } from "@/lib/text/slug";

/** Props of {@link SwapListActions}. */
export interface SwapListActionsProps {
  /** Null while the lists are read: the buttons keep their place, and do nothing. */
  readonly difference: ListDifference | null;
  /** The CSV's name, without its extension. */
  readonly fileName: string;
}

/** The two buttons; each says it is off when it has nothing to give. */
export function SwapListActions({
  difference,
  fileName,
}: SwapListActionsProps) {
  const t = useTranslations("builder.builds.compare");
  const [copied, copy, refused] = useCopyToClipboard();
  const text = useMemo(
    () => (difference ? swapListText(difference) : ""),
    [difference]
  );
  const hasRows = difference !== null && difference.rows.length > 0;
  const download = () => {
    if (!difference || !hasRows) return;
    downloadTextFile(
      swapListCsv(difference),
      `${fileStem(fileName)}.csv`,
      "text/csv;charset=utf-8;"
    );
  };
  const Icon = copied ? Check : Copy;
  return (
    <div className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        {/* `aria-disabled`: a button that turns off must not drop the focus it has. */}
        <Button
          variant="secondary"
          aria-disabled={text === ""}
          onClick={() => {
            if (text !== "") void copy(text);
          }}
          className="aria-disabled:opacity-50"
        >
          <Icon className="h-4 w-4" aria-hidden />
          {copied ? t("copied") : t("copy")}
        </Button>
        <Button
          variant="secondary"
          aria-disabled={!hasRows}
          onClick={download}
          className="aria-disabled:opacity-50"
        >
          <Download className="h-4 w-4" aria-hidden />
          {t("download")}
        </Button>
      </div>
      <output className="sr-only">{copied ? t("copied") : ""}</output>
      {refused && <CopyByHand text={text} />}
    </div>
  );
}
