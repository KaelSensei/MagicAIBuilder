"use client";
/**
 * The two ways to take a list out of the page: copy it as text, download it as CSV (I-55 3.7).
 *
 * Deck building (ui), loaded with the dialogs that show one. A copy the browser refuses leaves the
 * text in a field to copy by hand.
 *
 * @module builder/builds/TextAndCsvActions
 */
import { useTranslations } from "next-intl";
import { Check, Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CopyByHand } from "@/components/ui/CopyByHand";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { downloadTextFile } from "@/lib/download-text-file";
import { fileStem } from "@/lib/text/slug";

/** Props of {@link TextAndCsvActions}. */
export interface TextAndCsvActionsProps {
  /** Empty when there is nothing to copy. */
  readonly text: string;
  /** Null when there is nothing to download. */
  readonly csv: string | null;
  readonly copyLabel: string;
  /** The CSV's name, without its extension. */
  readonly fileName: string;
}

/** The two buttons; each says it is off when it has nothing to give. */
export function TextAndCsvActions({
  text,
  csv,
  copyLabel,
  fileName,
}: TextAndCsvActionsProps) {
  const t = useTranslations("builder.builds.compare");
  const [copied, copy, refused] = useCopyToClipboard();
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
          {copied ? t("copied") : copyLabel}
        </Button>
        <Button
          variant="secondary"
          aria-disabled={csv === null}
          onClick={() => {
            if (csv === null) return;
            downloadTextFile(
              csv,
              `${fileStem(fileName)}.csv`,
              "text/csv;charset=utf-8;"
            );
          }}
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
