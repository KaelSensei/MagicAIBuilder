"use client";

/**
 * The Duplicate, Save for offline (I-19) and Delete buttons of a deck on
 * `/decks`, and for a Commander deck the link to its completion page (I-76),
 * in the grid card's corner and in
 * the list row's last cell.
 *
 * They sit beside the deck's link, never inside it (WCAG 4.1.2: a button nested
 * in a link has no reliable role, and its name leaks into the link's name).
 * On a device that can hover they appear while the card or the row is hovered
 * or holds focus; on a touch screen, which cannot hover, they are always shown.
 * Both views read this one rule (I-04 slice 15): the list row used to hide them
 * until hovered, so keyboard focus landed on invisible buttons (WCAG 2.4.7).
 */
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Copy, Loader2, PackagePlus, Trash2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { Deck } from "@/lib/deck/types";
import { OfflineDeckButton } from "@/components/offline/OfflineDeckButton";

/** Where the buttons sit: the grid card's top-right corner, or a list row's cell. */
export type DeckActionsPlacement = "card" | "row";

const PLACEMENT_CLASS: Readonly<Record<DeckActionsPlacement, string>> = {
  card: "absolute top-2 right-2 z-10 flex items-center gap-1 [&>*]:bg-black/70 [&>*]:text-white",
  row: "inline-flex items-center gap-1",
};

interface DeckCardActionsProps {
  readonly deck: Pick<Deck, "id" | "name" | "format">;
  readonly placement: DeckActionsPlacement;
  readonly onDelete: (e: React.MouseEvent, id: string) => void;
  readonly onDuplicate: (e: React.MouseEvent, id: string) => void;
  readonly isDeleting: boolean;
  readonly isDuplicating: boolean;
}

interface ActionButtonProps {
  readonly label: string;
  readonly isBusy: boolean;
  readonly icon: ReactNode;
  readonly hoverTone: string;
  readonly onClick: (e: React.MouseEvent) => void;
}

/**
 * size-7 is a 28 px target around a 14 px icon (WCAG 2.5.8 asks for 24 px),
 * and 44 px on a coarse pointer, as primary controls on a phone (I-117).
 * Shown on touch screens; hidden on hover-capable pointers until the card or
 * row, the caller's Tailwind `group`, is hovered or holds focus.
 */
const ACTION_BUTTON_CLASS =
  "inline-flex size-7 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 items-center justify-center rounded-[var(--radius-control)] text-[var(--text-secondary)] transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100 disabled:opacity-60";

/** One icon button; a spinner replaces its icon while its action runs. */
function ActionButton({
  label,
  isBusy,
  icon,
  hoverTone,
  onClick,
}: ActionButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isBusy}
      className={`${ACTION_BUTTON_CLASS} ${hoverTone}`}
      aria-label={label}
    >
      {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : icon}
    </button>
  );
}

/**
 * A deck's Duplicate and Delete buttons, placed inside an element with
 * Tailwind's `group` class that also holds the deck's link as a sibling: a
 * positioned grid card, or a list row.
 *
 * @param props.deck The deck the buttons act on; its name goes into each label.
 * @param props.placement `card` pins them to the positioned card's top-right
 *   corner; `row` lays them inline in a table cell.
 * @param props.onDelete Called with the click and the deck id; the caller owns
 *   the confirmation and the request.
 * @param props.onDuplicate Called with the click and the deck id.
 * @param props.isDeleting Disables Delete and shows its spinner.
 * @param props.isDuplicating Disables Duplicate and shows its spinner.
 */
export function DeckCardActions({
  deck,
  placement,
  onDelete,
  onDuplicate,
  isDeleting,
  isDuplicating,
}: DeckCardActionsProps) {
  const t = useTranslations("deck");

  return (
    <div className={PLACEMENT_CLASS[placement]}>
      <ActionButton
        label={t("card.duplicate", { name: deck.name })}
        isBusy={isDuplicating}
        icon={<Copy className="h-3.5 w-3.5" />}
        hoverTone="hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
        onClick={(e) => onDuplicate(e, deck.id)}
      />
      {deck.format === "commander" && (
        <Link
          href={`/decks/${deck.id}/complete`}
          aria-label={t("card.complete", { name: deck.name })}
          className={`${ACTION_BUTTON_CLASS} hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]`}
        >
          <PackagePlus className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      )}
      <OfflineDeckButton
        deck={deck}
        iconOnly
        className={`${ACTION_BUTTON_CLASS} hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]`}
      />
      <ActionButton
        label={t("card.delete", { name: deck.name })}
        isBusy={isDeleting}
        icon={<Trash2 className="h-3.5 w-3.5" />}
        hoverTone="hover:bg-[var(--surface-hover)] hover:text-[var(--tone-danger)]"
        onClick={(e) => onDelete(e, deck.id)}
      />
    </div>
  );
}
