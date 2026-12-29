"use client";
/**
 * The first cell of a line of the deck's table: the card's name, which opens it
 * and names the line, with its selection box and its warnings. It stays at the
 * side while the other cells scroll.
 *
 * Deck building (ui), loaded with `DeckTableView`.
 *
 * @module deck/DeckTableNameCell
 */
import { AlertTriangle, Ban, Zap } from "lucide-react";
import { useTranslations } from "next-intl";
import { useLocalizedDeckName } from "@/components/card/LocalizedDeckTextContext";
import type { CardPicking } from "@/components/deck/card-picking";
import { CardPickButton } from "@/components/deck/CardSelectBox";
import { CardWarning } from "@/components/deck/CardWarning";
import { RulebreakerAdmissionNote } from "@/components/deck/RulebreakerAdmissionNote";
import { cn } from "@/components/ui/utils";
import type { DeckFormat } from "@/lib/deck/formats";
import { isGameChangerInFormat } from "@/lib/deck/game-changer-mark";
import type { DeckCard } from "@/lib/deck/types";
import type { RulebreakerAdmission } from "@/modules/format-rules";

/** The look every cell of a line shares. */
export const TABLE_CELL_CLASS =
  "border-b border-[var(--line)] px-2 py-0 whitespace-nowrap group-hover:bg-[var(--surface-hover)]";

/** The card, and what the deck says about it. */
export interface DeckTableNameCellProps {
  readonly card: DeckCard;
  readonly format: DeckFormat;
  readonly isViolation: boolean;
  /** The rulebreaker commander's admission of this off-identity card, if any. */
  readonly admission?: RulebreakerAdmission;
  readonly onCardClick?: (card: DeckCard) => void;
  /** The main deck's selection; while the player selects, each line has a box. */
  readonly picking: CardPicking;
}

/**
 * The card's name, which opens it, with its box and its warnings. A name longer
 * than the cell is cut, since a second line would make the row taller: the card
 * it opens says it in full.
 */
export function DeckTableNameCell({
  card,
  format,
  isViolation,
  admission,
  onCardClick,
  picking,
}: DeckTableNameCellProps) {
  const t = useTranslations("builder");
  const tCard = useTranslations("card");
  const name = useLocalizedDeckName(card.name);
  const isPicked = picking.ids.has(card.id);
  return (
    <th
      scope="row"
      className={cn(
        TABLE_CELL_CLASS,
        // Opaque: the other cells pass under it.
        "sticky left-0 z-10 bg-[var(--background)] px-0 text-left font-normal",
        isPicked && "shadow-[inset_3px_0_0_var(--accent)]"
      )}
    >
      <div className="flex max-w-72 items-center gap-1 pr-1 max-sm:w-40">
        {picking.isOn && (
          <CardPickButton
            cardName={name}
            isSelected={isPicked}
            onToggle={() => picking.toggle(card.id, false)}
            className="flex h-6 w-7 shrink-0 items-center justify-center outline-offset-[-2px]"
            unpressedClassName="border-[var(--border)]"
          />
        )}
        <button
          type="button"
          onClick={() => onCardClick?.(card)}
          className="h-6 min-w-0 flex-1 truncate px-2 text-left outline-offset-[-2px] hover:text-[var(--accent-text)]"
        >
          {name}
        </button>
        {isViolation && (
          <CardWarning
            icon={AlertTriangle}
            label={t("colorIdentityViolation")}
          />
        )}
        {card.isBanned && <CardWarning icon={Ban} label={tCard("banned")} />}
        {isGameChangerInFormat(card, format) && (
          <CardWarning
            icon={Zap}
            label={tCard("gameChanger")}
            className="text-[var(--tone-warning)]"
          />
        )}
      </div>
      <RulebreakerAdmissionNote
        admission={admission}
        cardName={name}
        layout="tile"
      />
    </th>
  );
}
