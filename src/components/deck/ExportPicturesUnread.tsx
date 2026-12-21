"use client";
/**
 * The Tabletop Simulator row's line when the printings could not be read
 * (I-50 requirement 4.1 and AC-50-04): the file would show every card by its
 * back, so the row says why, and Try again reads the printings again. It is
 * an alert, as the dialog's other failures are.
 *
 * Deck interchange, UI. Not responsible for the read itself
 * (`useExportContext`).
 *
 * @module components/deck/ExportPicturesUnread
 */
import { useTranslations } from "next-intl";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface ExportPicturesUnreadProps {
  /** The target's display name, "Tabletop Simulator". */
  readonly format: string;
  /** Reads the printings again. */
  readonly onRetry: () => void;
}

/** Why the file would show only backs, and Try again. */
export function ExportPicturesUnread({
  format,
  onRetry,
}: ExportPicturesUnreadProps) {
  const t = useTranslations("deck.export.tts");
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2">
      <p role="alert" className="text-xs text-[var(--text-secondary)]">
        {t("picturesUnread", { format })}
      </p>
      <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        {t("retry")}
      </Button>
    </div>
  );
}
