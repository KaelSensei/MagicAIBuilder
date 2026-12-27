"use client";
/**
 * The pieces around the field of the Bulk Edit dialog: its header, the save's progress line and its
 * buttons.
 *
 * Deck building (ui), used by `BulkEditDialog`.
 *
 * @module deck/BulkEditParts
 */
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import * as Dialog from "@radix-ui/react-dialog";
import { X, Loader2, FileText } from "lucide-react";
import {
  DIALOG_CLOSE_TARGET,
  DIALOG_FOOTER_IN_PADDING,
} from "@/components/ui/dialog-layout";
import { STATUS_TEXT_CLASS, StatusIcon } from "@/components/ui/StatusIcon";
import { cn } from "@/components/ui/utils";
import { getFormatConfig, type DeckFormat } from "@/lib/deck/formats";
import type { SaveStatus } from "./use-edited-list";

const DESCRIPTION_RICH_TAGS = {
  code: (chunks: ReactNode) => (
    <code className="text-xs bg-[var(--surface-hover)] px-1 rounded">
      {chunks}
    </code>
  ),
};

/** The title, the close button and how to write a list. */
export function BulkEditHeader({
  title,
  format,
}: {
  readonly title: string;
  readonly format: DeckFormat;
}) {
  const t = useTranslations("deck");
  return (
    <>
      <div className="flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-[var(--accent-text)]" />
          <Dialog.Title className="text-base font-semibold text-[var(--text-primary)]">
            {title}
          </Dialog.Title>
        </div>
        <Dialog.Close asChild>
          <button
            type="button"
            aria-label={t("bulkEdit.close")}
            className={cn(
              DIALOG_CLOSE_TARGET,
              "p-1 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
            )}
          >
            <X className="w-4 h-4" />
          </button>
        </Dialog.Close>
      </div>

      <Dialog.Description className="text-sm text-[var(--text-secondary)] shrink-0">
        {t.rich(
          getFormatConfig(format).hasCommander
            ? "bulkEdit.description"
            : "bulkEdit.descriptionNoCommander",
          DESCRIPTION_RICH_TAGS
        )}
      </Dialog.Description>
    </>
  );
}

function getStatusTextClass(status: SaveStatus): string {
  if (status === "error") return STATUS_TEXT_CLASS.error;
  if (status === "done") return STATUS_TEXT_CLASS.ok;
  return "text-[var(--text-secondary)]";
}

interface SaveStatusMessageProps {
  readonly status: SaveStatus;
  /** The line to show; the caller renders nothing while it is empty. */
  readonly message: string;
}

/**
 * The save's progress line. A failure is an alert, so it interrupts; progress
 * and success are a polite status in a native `<output>` (Sonar S6819), which
 * states the politeness and atomicity that `role="status"` implied.
 */
export function SaveStatusMessage({ status, message }: SaveStatusMessageProps) {
  const className = `flex items-center gap-2 text-sm shrink-0 ${getStatusTextClass(status)}`;
  if (status === "error") {
    return (
      <div role="alert" className={className}>
        <StatusIcon status="error" className="h-4 w-4" />
        {message}
      </div>
    );
  }
  return (
    <output aria-live="polite" aria-atomic="true" className={className}>
      {status === "saving" && (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
      )}
      {status === "done" && <StatusIcon status="ok" className="h-4 w-4" />}
      {message}
    </output>
  );
}

/** Cancel and Save. */
export function BulkEditButtons({
  status,
  hasText,
  onCancel,
  onSave,
}: {
  readonly status: SaveStatus;
  readonly hasText: boolean;
  readonly onCancel: () => void;
  readonly onSave: () => void;
}) {
  const t = useTranslations("deck");
  return (
    <div
      className={cn(
        DIALOG_FOOTER_IN_PADDING,
        "flex items-center justify-end gap-2 shrink-0"
      )}
    >
      <button
        type="button"
        onClick={onCancel}
        disabled={status === "saving"}
        className="px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--line)] rounded hover:border-[var(--text-secondary)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {t("import.cancel")}
      </button>
      <button
        type="button"
        onClick={onSave}
        disabled={!hasText || status === "saving" || status === "done"}
        className="px-4 py-2 text-sm bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
      >
        {status === "saving" && (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        )}
        {status === "done" ? t("bulkEdit.savedButton") : t("bulkEdit.save")}
      </button>
    </div>
  );
}
