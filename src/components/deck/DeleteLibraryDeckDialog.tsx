"use client";
/**
 * Asks before My Decks deletes a deck, and says there why a delete failed.
 *
 * Deck library (ui). Draws the question `useDeckDeletion` holds. The builder's
 * own "Delete deck" button asks in `DeleteDeckButton`.
 *
 * @module deck/DeleteLibraryDeckDialog
 */
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  DECK_DELETE_FAILURE_MESSAGES,
  type DeckDeletionQuestion,
} from "@/hooks/useDeckDeletion";

interface DeleteLibraryDeckDialogProps {
  readonly question: DeckDeletionQuestion;
  /** Where focus goes once the deck, and its Delete button, are gone. */
  readonly returnFocusFallback: () => HTMLElement | null;
}

/** The dialog that names the deck to delete, or nothing while none is asked about. */
export function DeleteLibraryDeckDialog({
  question,
  returnFocusFallback,
}: DeleteLibraryDeckDialogProps) {
  const t = useTranslations("dialogs");
  const tCommon = useTranslations("common");
  const { asked, busy, failure, close, confirm } = question;
  if (asked === null) return null;

  return (
    <ConfirmDialog
      open
      title={t("deleteNamed", { name: asked.name })}
      confirmLabel={busy ? t("deleting") : t("delete")}
      busy={busy}
      failure={
        failure && (
          <p role="alert" className="text-sm text-[var(--tone-danger)]">
            {tCommon(DECK_DELETE_FAILURE_MESSAGES[failure])}
          </p>
        )
      }
      onConfirm={() => void confirm()}
      onClose={close}
      returnFocusFallback={returnFocusFallback}
    >
      <p>{t("irreversible")}</p>
    </ConfirmDialog>
  );
}
