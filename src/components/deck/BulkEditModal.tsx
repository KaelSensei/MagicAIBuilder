"use client";
/**
 * Bulk Edit of the open deck: the main build's list as plain text (`BulkEditDialog`), saved through
 * the deck store.
 *
 * Deck building (ui). `BulkEditButton` opens it through `BulkEditModalSlot`, which loads this module
 * on demand.
 *
 * @module deck/BulkEditModal
 */
import { useTranslations } from "next-intl";
import { resolveEditedList } from "@/lib/deck/bulk-edit-lookup";
import type { ImportResult } from "@/lib/deck/import";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import { logger } from "@/lib/logger";
import { bulkEditFailureMessageKey, isDeckConflict } from "./bulk-edit-failure";
import { BulkEditDialog } from "./BulkEditDialog";
import { useBulkEditRejection } from "./use-bulk-edit-rejection";
import type { ListSaveOutcome } from "./use-edited-list";

/** The deck to edit, whether its dialog is open, and who hears that it should close. */
export interface BulkEditModalProps {
  readonly deck: Deck;
  readonly open: boolean;
  /** Must keep its identity across renders, as a state setter does. */
  readonly onOpenChange: (open: boolean) => void;
}

/** The deck as text, saved as one change; controlled by its host. */
export function BulkEditModal({
  deck,
  open,
  onOpenChange,
}: BulkEditModalProps) {
  const t = useTranslations("deck");
  const rejectionMessage = useBulkEditRejection(deck.format);
  const activeDeckId = useDeckStore((s) => s.activeDeckId);
  const applyBulkEdit = useDeckStore((s) => s.applyBulkEdit);

  /**
   * Saves only what the edited list changes, as one atomic request. Printings
   * and new names are looked up first; the deck is untouched when the list is
   * refused.
   */
  async function saveChanges(
    parsed: ImportResult,
    tell: (message: string) => void
  ): Promise<ListSaveOutcome> {
    const resolution = await resolveEditedList(deck, parsed, (count) =>
      tell(t("import.validating", { count }))
    );
    if (resolution.status === "unchanged") return { kind: "saved" };
    if (resolution.status !== "ready") {
      return { kind: "refused", message: rejectionMessage(resolution) };
    }
    tell(t("bulkEdit.saving"));
    await applyBulkEdit(resolution.edit);
    return { kind: "saved" };
  }

  return (
    <BulkEditDialog
      title={t("bulkEdit.title", { name: deck.name })}
      deck={deck}
      open={open}
      onOpenChange={onOpenChange}
      onSave={async ({ parsed }, tell) => {
        if (!activeDeckId) {
          return { kind: "refused", message: t("import.noDeckSelected") };
        }
        try {
          return await saveChanges(parsed, tell);
        } catch (err) {
          // The thrown text is diagnostic: it goes to the log, never on screen
          // (I-01). After a stale copy the store reloads the deck behind the
          // dialog: the list goes back to the deck, and follows the reload if it
          // lands later, so the player redoes their changes on the deck as it is.
          logger.error("Unexpected error", "BulkEditModal.save", err);
          return {
            kind: "refused",
            message: t(bulkEditFailureMessageKey(err)),
            isTextReset: isDeckConflict(err),
          };
        }
      }}
    />
  );
}
