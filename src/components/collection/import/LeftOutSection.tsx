"use client";
/**
 * The rows an import leaves out, each with its line in the file and the reason,
 * to copy or download, correct and import again.
 *
 * Collection context, page UI.
 *
 * @module components/collection/import/LeftOutSection
 */
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { CopyRefusedNotice } from "@/components/ui/CopyRefusedNotice";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import type { ImportFile } from "@/lib/collection/import/import-file";
import type { LeftOutRow } from "@/lib/collection/import/import-rows";
import { leftOutCsv } from "@/lib/collection/import/left-out-csv";
import { downloadTextFile } from "@/lib/download-text-file";
import { PreviewSection } from "./PreviewSection";
import { TOUCH_TARGET } from "./StepFooter";

/** The section; nothing when every row is imported. */
export function LeftOutSection({
  file,
  leftOut,
}: {
  readonly file: ImportFile;
  readonly leftOut: readonly LeftOutRow[];
}) {
  const t = useTranslations("collection.import.preview");
  const [copied, copy, refused] = useCopyToClipboard();
  return (
    <PreviewSection
      title={t("leftOut", { count: leftOut.length })}
      items={leftOut}
      itemKey={({ line }) => String(line)}
      renderItem={({ line, name, reason }) => (
        <>
          <span className="min-w-0 break-words">
            {name || t("noName")}
            <span className="block text-xs text-[var(--text-secondary)]">
              {t(`reason.${reason}`)}
            </span>
          </span>
          <span className="shrink-0 text-xs text-[var(--text-secondary)] tabular-nums">
            {t("line", { line })}
          </span>
        </>
      )}
    >
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          className={TOUCH_TARGET}
          onClick={() => void copy(leftOutCsv(file, leftOut))}
        >
          {copied ? t("rowsCopied") : t("copyRows")}
        </Button>
        <Button
          variant="secondary"
          className={TOUCH_TARGET}
          onClick={() =>
            downloadTextFile(
              leftOutCsv(file, leftOut),
              "collection-rows-left-out.csv",
              "text/csv;charset=utf-8;"
            )
          }
        >
          {t("downloadRows")}
        </Button>
      </div>
      {refused && <CopyRefusedNotice instead="download" className="mt-2" />}
    </PreviewSection>
  );
}
