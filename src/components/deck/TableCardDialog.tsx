"use client";
/**
 * A card of the table view, shown whole (I-50 requirement 6.1), and the way to
 * the card before or after it (I-93): a sheet from the bottom edge on a phone,
 * centred from `sm` up (I-117 requirement 5.1).
 *
 * It only reads: no life total, no commander damage, no timer and no way to add
 * a card (I-93, AC-93-02 and AC-93-100).
 *
 * Deck building (ui), used by `TableDeckReader`. `Modal` keeps the focus inside
 * while it is open and gives it back to the line that opened it.
 *
 * @module components/deck/TableCardDialog
 */
import type { KeyboardEvent, ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  DIALOG_CLOSE_TARGET,
  DIALOG_POSITION,
} from "@/components/ui/dialog-layout";
import { Modal, ModalTitle } from "@/components/ui/Modal";
import { cn } from "@/components/ui/utils";
import {
  placeInReadingOrder,
  type TableCard,
} from "@/lib/deck/table-deck-groups";
import { WholeCard } from "./WholeCard";

/**
 * The card above its two buttons, under the thumbs of a phone held upright. On
 * a screen too short for that (a phone held sideways), the buttons stand on
 * each side and the card takes the whole height.
 */
const READING_LAYOUT =
  "grid grid-cols-2 gap-x-2 gap-y-3 px-4 pb-4 [@media(max-height:30rem)]:grid-cols-[auto_1fr_auto] [@media(max-height:30rem)]:items-center";

/**
 * The card's cell. Its width follows the height the screen leaves, at a card's
 * 488:680, so the whole sheet is read without scrolling: 10 rem for the name,
 * the buttons and the gaps, 6 rem when the buttons stand beside the card.
 */
const CARD_CELL =
  "order-first col-span-2 mx-auto w-[min(100%,24rem,(100dvh-10rem)*0.717)] [@media(max-height:30rem)]:order-none [@media(max-height:30rem)]:col-span-1 [@media(max-height:30rem)]:w-[min(100%,(100dvh-6rem)*0.717)]";

/** What a caller draws in the dialog in place of, or beside, the card alone. */
export interface CardDialogSlots {
  /** The card's picture; the card drawn whole when left out. */
  readonly renderPicture?: (card: TableCard) => ReactNode;
  /** What follows the card and its two buttons, such as its text. */
  readonly renderDetails?: (card: TableCard) => ReactNode;
}

interface TableCardDialogProps extends CardDialogSlots {
  /** The card to show, or null while the dialog is closed. */
  readonly card: TableCard | null;
  /** The cards to step through, in reading order; `card` is one of them. */
  readonly cards: readonly TableCard[];
  /** Shows the card before or after. */
  readonly onStep: (card: TableCard) => void;
  readonly onClose: () => void;
}

interface StepButtonProps {
  readonly direction: "previous" | "next";
  /** The card the step leads to. */
  readonly target: TableCard | undefined;
  readonly onStep: (target: TableCard | undefined) => void;
}

/** The button to the card before or after. */
function StepButton({ direction, target, onStep }: StepButtonProps) {
  const t = useTranslations("deck.tableView");
  const isPrevious = direction === "previous";
  const Chevron = isPrevious ? ChevronLeft : ChevronRight;
  return (
    <Button
      variant="secondary"
      onClick={() => onStep(target)}
      // Not `disabled`: at an end the button would lose the reader's focus.
      aria-disabled={!target}
      // The narrow padding keeps "Carte précédente" on one line at 360 px.
      className={cn(
        "px-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 [@media(max-height:30rem)]:px-3.5 [@media(pointer:coarse)]:min-h-11",
        !isPrevious && "flex-row-reverse"
      )}
    >
      <Chevron className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="[@media(max-height:30rem)]:sr-only">
        {t(isPrevious ? "previousCard" : "nextCard")}
      </span>
    </Button>
  );
}

/**
 * The dialog, named after its card. The left and right arrow keys step like
 * the two buttons, and both stop at the ends of the sequence.
 *
 * From `sm` up its width is fixed, so the buttons stay under the pointer from
 * one card to the next, however long the name is.
 */
export function TableCardDialog({
  card,
  cards,
  onStep,
  onClose,
  renderPicture,
  renderDetails,
}: TableCardDialogProps) {
  const t = useTranslations();
  if (!card) return null;
  const { current, total, previous, next } = placeInReadingOrder(
    cards,
    card.id
  );

  function step(target: TableCard | undefined) {
    if (target) onStep(target);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    // With a modifier the key is the browser's: Alt+Left goes back a page.
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }
    if (event.key === "ArrowLeft") step(previous);
    if (event.key === "ArrowRight") step(next);
  }

  return (
    <Modal
      open
      onClose={onClose}
      showClose={false}
      maxWidth="sm:w-[26rem] sm:max-w-[90vw]"
      className={cn(
        DIALOG_POSITION,
        "overflow-y-auto max-sm:mx-0 max-sm:safe-pb-4 sm:mx-0"
      )}
      onKeyDown={handleKeyDown}
    >
      <div className="flex items-center justify-between gap-4 px-4 py-2">
        <ModalTitle className="min-w-0 text-xl leading-tight font-semibold break-words text-[var(--text-primary)]">
          {card.name}
        </ModalTitle>
        {/* The dialog's name is not read again when it changes: this is. */}
        <output className="ml-auto shrink-0 text-[0.8125rem] text-[var(--text-secondary)] tabular-nums">
          <span className="sr-only">{card.name}, </span>
          {t("deck.tableView.cardPosition", { current, total })}
        </output>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("common.actions.close")}
          className={cn(
            DIALOG_CLOSE_TARGET,
            "shrink-0 text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          )}
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div className={READING_LAYOUT}>
        <StepButton direction="previous" target={previous} onStep={step} />
        <div className={CARD_CELL}>
          {/* A new element per card: a kept one shows the old image until the
              new one has loaded, under the new name. */}
          {renderPicture?.(card) ?? (
            <WholeCard
              key={card.id}
              name={card.name}
              imageUri={card.imageUri}
            />
          )}
        </div>
        <StepButton direction="next" target={next} onStep={step} />
      </div>
      {renderDetails?.(card)}
    </Modal>
  );
}
