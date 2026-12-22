"use client";
/**
 * A card of the table view, shown whole (I-50 requirement 6.1): a sheet from
 * the bottom edge on a phone, centred from `sm` up (I-117 requirement 5.1).
 *
 * Deck building (ui), used by `TableDeckView`. `Modal` keeps the focus inside
 * while it is open and gives it back to the line that opened it.
 *
 * @module components/deck/TableCardDialog
 */
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import {
  DIALOG_CLOSE_TARGET,
  DIALOG_POSITION,
} from "@/components/ui/dialog-layout";
import { Modal, ModalTitle } from "@/components/ui/Modal";
import { cn } from "@/components/ui/utils";
import type { TableCard } from "@/lib/deck/table-deck-groups";
import { WholeCard } from "./WholeCard";

interface TableCardDialogProps {
  /** The card to show, or null while the dialog is closed. */
  readonly card: TableCard | null;
  readonly onClose: () => void;
}

/**
 * The dialog, named after its card.
 *
 * The card is at most as wide as the screen's height allows, so it is read
 * without scrolling on a phone held sideways too.
 */
export function TableCardDialog({ card, onClose }: TableCardDialogProps) {
  const t = useTranslations("common.actions");
  if (!card) return null;

  return (
    <Modal
      open
      onClose={onClose}
      showClose={false}
      maxWidth="sm:w-auto sm:max-w-[90vw]"
      className={cn(DIALOG_POSITION, "max-sm:mx-0 max-sm:safe-pb-4 sm:mx-0")}
    >
      <div className="flex items-center justify-between gap-4 px-4 py-2">
        <ModalTitle className="min-w-0 text-base font-semibold break-words text-[var(--text-primary)]">
          {card.name}
        </ModalTitle>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("close")}
          className={cn(
            DIALOG_CLOSE_TARGET,
            "shrink-0 text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          )}
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div className="mx-auto w-[min(100vw-2rem,24rem,60dvh)] pb-4">
        <WholeCard name={card.name} imageUri={card.imageUri} />
      </div>
    </Modal>
  );
}
