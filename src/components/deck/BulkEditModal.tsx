"use client";
// Bulk Edit modal — edit the entire deck as plain text, Moxfield-style.
// `BulkEditButton` opens it through `BulkEditModalSlot`, which loads this module on demand.
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import * as Dialog from "@radix-ui/react-dialog";
import { X, Loader2, FileText } from "lucide-react";
import {
  DIALOG_CLOSE_TARGET,
  DIALOG_FOOTER_IN_PADDING,
  DIALOG_POSITION,
} from "@/components/ui/dialog-layout";
import { STATUS_TEXT_CLASS, StatusIcon } from "@/components/ui/StatusIcon";
import { cn } from "@/components/ui/utils";
import { useDialogClosing } from "@/hooks/useDialogClosing";
import { useDialogFocusReturn } from "@/hooks/useDialogFocusReturn";
import { ImportLeftOutTags } from "@/components/deck/ImportLeftOutTags";
import { ImportZeroCopyLines } from "@/components/deck/ImportZeroCopyLines";
import { decklistExample } from "@/lib/deck/decklist-example";
import { getFormatConfig } from "@/lib/deck/formats";
import { deckAsItsFormatReadsIt } from "@/lib/deck/leftover-commander";
import type { TaggedLine } from "@/lib/deck/line-marks";
import { exportToText, parseTextDecklist, type ImportResult } from "@/lib/deck/import";
import type { BulkEditRejection } from "@/lib/deck/bulk-edit";
import { resolveEditedList } from "@/lib/deck/bulk-edit-lookup";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import { cardsFromZoneSource } from "@/lib/deck/zone-source";
import { logger } from "@/lib/logger";
import { bulkEditFailureMessageKey, isDeckConflict } from "./bulk-edit-failure";

/** The deck to edit, whether its dialog is open, and who hears that it should close. */
export interface BulkEditModalProps {
  readonly deck: Deck;
  readonly open: boolean;
  /** Must keep its identity across renders, as a state setter does. */
  readonly onOpenChange: (open: boolean) => void;
}

type SaveStatus = "idle" | "saving" | "done" | "error";

const DESCRIPTION_RICH_TAGS = {
  code: (chunks: ReactNode) => (
    <code className="text-xs bg-[var(--surface-hover)] px-1 rounded">
      {chunks}
    </code>
  ),
};

function getStatusTextClass(status: SaveStatus): string {
  if (status === "error") return STATUS_TEXT_CLASS.error;
  if (status === "done") return STATUS_TEXT_CLASS.ok;
  return "text-[var(--text-secondary)]";
}

/**
 * The list the dialog shows before the player types. Every row the save
 * compares against is listed, so none can vanish unseen.
 */
function deckListText(deck: Deck): string {
  // CR 903.3: a commander its format does not have is one of the deck's lines.
  const listed = deckAsItsFormatReadsIt(deck);
  return exportToText(
    listed.commander,
    listed.partner,
    cardsFromZoneSource(listed),
    listed.companion
  );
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
function SaveStatusMessage({ status, message }: SaveStatusMessageProps) {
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

/** The deck as text, saved as one change; controlled by its host. */
export function BulkEditModal({ deck, open, onOpenChange }: BulkEditModalProps) {
  const t = useTranslations("deck");
  // What the player typed, or null while they have typed nothing since the
  // dialog opened. The store replaces the deck object whenever a save answers
  // with a new version or a queued row write settles; typed text must outlive
  // those, while an untouched list follows them to show the deck as it is.
  const [typedText, setTypedText] = useState<string | null>(null);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [message, setMessage] = useState("");
  // What a saved list carried that the deck does not keep: its tags, its lines with 0 copies.
  const [taggedLines, setTaggedLines] = useState<readonly TaggedLine[]>([]);
  const [zeroCopyNames, setZeroCopyNames] = useState<readonly string[]>([]);
  // Runs once the dialog has closed, or as it reopens before that, so it
  // always opens on the deck as it is, without the text typed before a close.
  const resetContent = useCallback(() => {
    setTypedText(null);
    setStatus("idle");
    setMessage("");
    setTaggedLines([]);
    setZeroCopyNames([]);
  }, []);
  const closing = useDialogClosing(open, onOpenChange, resetContent);
  const focusReturn = useDialogFocusReturn();

  const activeDeckId = useDeckStore((s) => s.activeDeckId);
  const applyBulkEdit = useDeckStore((s) => s.applyBulkEdit);

  const deckText = useMemo(
    () => (open ? deckListText(deck) : ""),
    [open, deck]
  );
  const text = typedText ?? deckText;

  /** Explains why the edited list cannot be saved as written. */
  function rejectionMessage(rejection: BulkEditRejection): string {
    switch (rejection.status) {
      case "unknownCards":
        return t("bulkEdit.unknownCards", { names: rejection.names.join(", ") });
      case "unknownPrintings":
        return t("bulkEdit.unknownPrintings", {
          lines: rejection.lines.join(", "),
        });
      case "bannedAsCommander":
        return t("bulkEdit.bannedAsCommander", {
          name: rejection.name,
          format: getFormatConfig(deck.format).label,
        });
      case "invalidPartner":
        return t("bulkEdit.invalidPartner", { name: rejection.name });
      case "invalidCompanion":
        return t(`bulkEdit.invalidCompanion.${rejection.reason}`, {
          name: rejection.name,
          format: getFormatConfig(deck.format).label,
        });
      default: {
        const exhaustive: never = rejection;
        return exhaustive;
      }
    }
  }

  /**
   * Saves only what the edited list changes, as one atomic request. Printings
   * and new names are looked up first; the deck is untouched when the list is
   * refused.
   *
   * @returns why the list was refused, or null once it is saved
   */
  async function saveChanges(parsed: ImportResult): Promise<BulkEditRejection | null> {
    const resolution = await resolveEditedList(deck, parsed, (count) =>
      setMessage(t("import.validating", { count }))
    );
    if (resolution.status === "unchanged") return null;
    if (resolution.status !== "ready") return resolution;
    setMessage(t("bulkEdit.saving"));
    await applyBulkEdit(resolution.edit);
    return null;
  }

  const handleSave = async () => {
    if (!text.trim()) return;
    if (!activeDeckId) {
      setStatus("error");
      setMessage(t("import.noDeckSelected"));
      return;
    }

    setStatus("saving");
    setMessage(t("bulkEdit.saving"));

    try {
      const parsed = parseTextDecklist(text);
      const lineCount =
        parsed.cards.length +
        [parsed.commander, parsed.partner, parsed.companion].filter(Boolean).length;
      if (lineCount === 0) {
        setStatus("error");
        setMessage(t("import.noCardsFound"));
        return;
      }

      const rejection = await saveChanges(parsed);
      if (rejection) {
        setStatus("error");
        setMessage(rejectionMessage(rejection));
        return;
      }

      setStatus("done");
      setMessage(t("bulkEdit.saved", { count: lineCount }));
      const { taggedLines: tagged = [], zeroCopyNames: zeroCopies = [] } =
        parsed;
      if (tagged.length > 0 || zeroCopies.length > 0) {
        // Named under the saved line, which stays until the player has read it.
        setTaggedLines(tagged);
        setZeroCopyNames(zeroCopies);
        return;
      }
      closing.closeSoon();
    } catch (err) {
      // The thrown text is diagnostic: it goes to the log, never on screen
      // (I-01). After a stale copy the store reloads the deck behind the
      // dialog: the list goes back to the deck, and follows the reload if it
      // lands later, so the player redoes their changes on the deck as it is.
      logger.error("Unexpected error", "BulkEditModal.save", err);
      if (isDeckConflict(err)) setTypedText(null);
      setStatus("error");
      setMessage(t(bulkEditFailureMessageKey(err)));
    }
  };

  // Count non-empty lines for the line counter
  const lineCount = text.split("\n").filter((l) => l.trim()).length;

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : closing.close())}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 z-40" />
        <Dialog.Content
          {...focusReturn}
          className={cn(
            DIALOG_POSITION,
            "sm:w-[580px] sm:max-w-[95vw] sm:max-h-[90vh] bg-[var(--surface)] border border-[var(--line)] rounded-t-lg sm:rounded-lg shadow-2xl p-6 flex flex-col gap-4"
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[var(--accent-text)]" />
              <Dialog.Title className="text-base font-semibold text-[var(--text-primary)]">
                {t("bulkEdit.title", { name: deck.name })}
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
              getFormatConfig(deck.format).hasCommander
                ? "bulkEdit.description"
                : "bulkEdit.descriptionNoCommander",
              DESCRIPTION_RICH_TAGS
            )}
          </Dialog.Description>

          {/* No `min-h-0`: in a low window the field would lie under the buttons. */}
          <div className="flex flex-col gap-1 flex-1">
            <textarea
              className="w-full flex-1 min-h-[55vh] bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] resize-none font-mono leading-relaxed"
              // The sample list is no name (WCAG 2.2 SC 1.3.1, 4.1.2).
              aria-label={t("bulkEdit.fieldLabel")}
              placeholder={decklistExample(deck.format)}
              value={text}
              onChange={(e) => setTypedText(e.target.value)}
              disabled={status === "saving"}
              spellCheck={false}
            />
            {/* Line counter */}
            <p className="text-xs text-[var(--text-secondary)] text-right">
              {t("bulkEdit.lineCount", { count: lineCount })}
            </p>
          </div>

          {/* Status message */}
          {message && <SaveStatusMessage status={status} message={message} />}
          <ImportLeftOutTags lines={taggedLines} />
          <ImportZeroCopyLines names={zeroCopyNames} />

          {/* Actions */}
          <div
            className={cn(
              DIALOG_FOOTER_IN_PADDING,
              "flex items-center justify-end gap-2 shrink-0"
            )}
          >
            <button
              type="button"
              onClick={closing.close}
              disabled={status === "saving"}
              className="px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--line)] rounded hover:border-[var(--text-secondary)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {t("import.cancel")}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={
                !text.trim() || status === "saving" || status === "done"
              }
              className="px-4 py-2 text-sm bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {status === "saving" && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              )}
              {status === "done"
                ? t("bulkEdit.savedButton")
                : t("bulkEdit.save")}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
