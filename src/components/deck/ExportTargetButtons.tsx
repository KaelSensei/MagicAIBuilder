"use client";
/**
 * The buttons of one export target in the export dialog: copy its text, and
 * download its file, the button showing the file's extension.
 *
 * Deck export (ui), inside `ExportModal`, which builds each target's result
 * and owns the "copied" state. Renders the result it is given; it exports
 * nothing itself.
 *
 * @module deck/ExportTargetButtons
 */
import { useTranslations } from "next-intl";
import { Check, Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { downloadTextFile } from "@/lib/download-text-file";
import type { ExportResult } from "@/lib/deck/export";

interface ExportTargetButtonsProps {
  /** The target's name on its buttons: a brand, or the catalog's plain text. */
  readonly label: string;
  /** The target's output for the open deck. */
  readonly result: ExportResult;
  /** False until the export context is read: no output is offered before (I-50 2.1). */
  readonly ready: boolean;
  /** True for a moment after this target's text was copied. */
  readonly copied: boolean;
  /** Copies this target's text. */
  readonly onCopy: () => void;
}

/** A download's extension, dot included: `.dek`, `.cod`, `.dck` or `.txt`. */
function extensionOf(fileName: string): string {
  return fileName.slice(fileName.lastIndexOf("."));
}

/** Copy and download for one export target. */
export function ExportTargetButtons({
  label,
  result,
  ready,
  copied,
  onCopy,
}: ExportTargetButtonsProps) {
  const t = useTranslations("deck");
  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={onCopy}
        disabled={!ready}
        className="flex-1 justify-start"
      >
        {copied ? (
          <Check className="w-3.5 h-3.5 text-green-400 shrink-0" />
        ) : (
          <Copy className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
        )}
        {copied ? t("export.copied") : t("export.copyFor", { format: label })}
      </Button>
      {/* Every format downloads; the button shows its file's extension */}
      <Button
        type="button"
        variant="primary"
        size="sm"
        onClick={() =>
          downloadTextFile(result.content, result.fileName, result.mimeType)
        }
        disabled={!ready}
        title={t("export.downloadFormat", { format: label })}
      >
        <Download className="w-3.5 h-3.5" />
        {extensionOf(result.fileName)}
      </Button>
    </div>
  );
}
