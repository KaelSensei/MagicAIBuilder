"use client";
/**
 * The buttons of one export target in the export dialog: copy its text, and
 * download its file, the button showing the file's extension. A target whose
 * client cannot read a paste of its file offers the download only. Under the
 * buttons of a play-online destination nobody has tested yet, a line says
 * "Not yet tested with <client>" (I-50 requirement 5.5, `isUntested`).
 *
 * Deck export (ui), inside `ExportModal`, which builds each target's result
 * and owns the copy's outcome. Renders the result it is given; it exports
 * nothing itself.
 *
 * @module deck/ExportTargetButtons
 */
import { useTranslations } from "next-intl";
import { Check, Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CopyRefusedNotice } from "@/components/ui/CopyRefusedNotice";
import type { ExportCopyOutcome } from "@/hooks/useExportCopy";
import { downloadTextFile } from "@/lib/download-text-file";
import {
  isUntested,
  type ExportResult,
  type ExportTarget,
} from "@/lib/deck/export";

/**
 * Targets offered as a file only, with no Copy button. XMage's paste ("From
 * clipboard") writes the text to a `.txt` file that `TxtDeckImporter` reads,
 * never `DckDeckImporter`, so a copied `.dck` would import no card; the
 * downloaded `.dck` is what XMage reads. XMage source, master `4f964b6`, read
 * 2026-12-06: `DeckImportClipboardDialog`, `DeckImporter.getDeckImporter`
 * (https://github.com/magefree/mage). Forge keeps its copy: its deck
 * editor's Import dialog reads a pasted `.dck`'s `[Commander]`, `[Main]` and
 * `[Sideboard]` headers and `N Name` lines, and skips `[metadata]` as
 * unknown text (`DeckRecognizer`, `DeckImportController.accept`; Forge
 * master `ef8103c`, read 2026-12-06, https://github.com/Card-Forge/forge).
 * Tabletop Simulator lists the files of its Saved Objects folder and has no
 * box to paste one into (I-50 requirement 4.8).
 */
const FILE_ONLY_TARGETS: ReadonlySet<ExportTarget> = new Set(["xmage", "tts"]);

interface ExportTargetButtonsProps {
  /** The target, which decides whether its text is offered for copying. */
  readonly format: ExportTarget;
  /** The target's name on its buttons: a brand, or the catalog's plain text. */
  readonly label: string;
  /** The target's output for the open deck. */
  readonly result: ExportResult;
  /** False until the export context is read: no output is offered before (I-50 2.1). */
  readonly ready: boolean;
  /**
   * What became of the latest copy of this target's text: "copied" for a
   * moment, "refused" when the browser refused, null when nothing is to say.
   */
  readonly copyOutcome: ExportCopyOutcome | null;
  /** Copies this target's text. */
  readonly onCopy: () => void;
}

/** A download's extension, dot included: `.dek`, `.cod`, `.dck`, `.json` or `.txt`. */
function extensionOf(fileName: string): string {
  return fileName.slice(fileName.lastIndexOf("."));
}

/** Copy and download for one export target. */
export function ExportTargetButtons({
  format,
  label,
  result,
  ready,
  copyOutcome,
  onCopy,
}: ExportTargetButtonsProps) {
  const t = useTranslations("deck");
  const copied = copyOutcome === "copied";
  const fileOnly = FILE_ONLY_TARGETS.has(format);
  const download = t("export.downloadFormat", { format: label });
  const extension = extensionOf(result.fileName);
  return (
    <div>
      <div className="flex items-center gap-2">
        {fileOnly ? null : (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onCopy}
            disabled={!ready}
            className="flex-1 justify-start"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[var(--tone-success)] shrink-0" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
            )}
            {copied
              ? t("export.copied")
              : t("export.copyFor", { format: label })}
          </Button>
        )}
        {/* Every format downloads; the button shows its file's extension, and a
          file-only target's button names the whole file */}
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() =>
            downloadTextFile(result.content, result.fileName, result.mimeType)
          }
          disabled={!ready}
          title={download}
          className={fileOnly ? "flex-1 justify-start" : undefined}
        >
          <Download className="w-3.5 h-3.5" />
          {fileOnly ? `${download} (${extension})` : extension}
        </Button>
      </div>
      {copyOutcome === "refused" ? (
        <CopyRefusedNotice instead="download" className="mt-1" />
      ) : null}
      {/* A play-online file nobody has imported into its client yet makes no
          promise that the client opens it (I-50 requirement 5.5) */}
      {isUntested(format) ? (
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          {t("export.untested", { client: label })}
        </p>
      ) : null}
    </div>
  );
}
