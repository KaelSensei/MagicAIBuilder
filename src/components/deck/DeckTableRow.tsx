"use client";
/**
 * One card of the deck's table: its name, which stays at the side while the
 * line scrolls, then a cell per column, then its moves.
 *
 * Deck building (ui), loaded with `DeckTableView`. The copies, the category and the
 * moves are the list's own controls, under the same names, so the copy limit,
 * the saves and the undo are the same (`CardQuantityStepper`,
 * `CardCategorySelect`).
 *
 * @module deck/DeckTableRow
 */
import { Bookmark, Layers, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { CardQuantityStepper } from "@/components/card/CardRowActions";
import {
  useLocalizedDeckName,
  useLocalizedDeckText,
} from "@/components/card/LocalizedDeckTextContext";
import { ManaCostDisplay } from "@/components/card/ManaSymbol";
import { DIMMED_ROW_ICON_BUTTON_CLASS } from "@/components/card/row-icon-button";
import { DeckCardOwnershipBadge } from "@/components/collection/DeckCardOwnershipBadge";
import { CardCategorySelect } from "@/components/deck/CardCategorySelect";
import {
  isFigureColumn,
  type TableColumn,
} from "@/components/deck/table-columns";
import {
  TABLE_CELL_CLASS,
  DeckTableNameCell,
  type DeckTableNameCellProps,
} from "@/components/deck/DeckTableNameCell";
import {
  HOLDABLE_CARD_CLASS,
  useCardPickGestures,
} from "@/components/deck/use-card-pick-gestures";
import { cn } from "@/components/ui/utils";
import { useManaCostWords } from "@/hooks/useManaCostWords";
import { formatUsdPrice } from "@/i18n/number-format";
import type { CardCategory, DeckCard } from "@/lib/deck/types";

/** What the editor does with a card of the table. */
export interface DeckTableCommands extends Pick<
  DeckTableNameCellProps,
  "onCardClick" | "picking"
> {
  readonly onRemoveCard: (id: string) => void;
  readonly onMoveToMaybeboard?: (id: string) => void;
  readonly onMoveToSideboard?: (id: string) => void;
  readonly onChangeCategory?: (id: string, category: CardCategory) => void;
}

interface DeckTableRowProps extends DeckTableCommands, DeckTableNameCellProps {
  /** The columns between the name and the moves. */
  readonly columns: readonly TableColumn[];
}

/** The cost as symbols, and in words for a screen reader. */
function ManaCost({ manaCost }: Pick<DeckCard, "manaCost">) {
  const inWords = useManaCostWords();
  if (!manaCost) return null;
  return (
    // `relative` holds the words, so they never widen the table.
    <span className="relative">
      <span aria-hidden="true" className="flex">
        <ManaCostDisplay manaCost={manaCost} />
      </span>
      <span className="sr-only">{inWords(manaCost)}</span>
    </span>
  );
}

/** The type line in the player's language, cut where the column ends. */
function TypeLine({ card }: Pick<DeckTableRowProps, "card">) {
  const typeLine = useLocalizedDeckText(card.name)?.typeLine || card.typeLine;
  return (
    <span
      title={typeLine}
      className="block max-w-48 truncate text-[var(--text-secondary)]"
    >
      {typeLine}
    </span>
  );
}

function Price({ price }: Pick<DeckCard, "price">) {
  const locale = useLocale();
  return price === null ? "—" : formatUsdPrice(locale, price);
}

/** What a card shows in a column. */
function columnContent(
  column: TableColumn,
  { card, onChangeCategory }: DeckTableRowProps
): ReactNode {
  switch (column) {
    case "quantity":
      return <CardQuantityStepper card={card} />;
    case "manaCost":
      return <ManaCost manaCost={card.manaCost} />;
    case "cmc":
      return card.cmc;
    case "type":
      return <TypeLine card={card} />;
    case "category":
      return (
        onChangeCategory && (
          <CardCategorySelect
            card={card}
            onChangeCategory={onChangeCategory}
            className="h-6 cursor-pointer rounded border border-[var(--border)] bg-[var(--surface)] px-1 text-[var(--text-primary)]"
          />
        )
      );
    case "price":
      return <Price price={card.price} />;
    case "ownership":
      return <DeckCardOwnershipBadge card={card} />;
    default: {
      const unhandled: never = column;
      return unhandled;
    }
  }
}

/** The card's moves out of the main deck. */
function MovesCell({
  card,
  onRemoveCard,
  onMoveToMaybeboard,
  onMoveToSideboard,
}: DeckTableRowProps) {
  const t = useTranslations("builder.zoneMoveTargets");
  const tCard = useTranslations("card");
  const name = useLocalizedDeckName(card.name);
  return (
    <td className={cn(TABLE_CELL_CLASS, "px-0")}>
      <div className="flex justify-end">
        {onMoveToMaybeboard && (
          <button
            type="button"
            onClick={() => onMoveToMaybeboard(card.id)}
            aria-label={tCard("moveNamedToMaybeboard", { name })}
            title={t("toMaybeboard")}
            className={DIMMED_ROW_ICON_BUTTON_CLASS}
          >
            <Bookmark className="h-3 w-3" aria-hidden="true" />
          </button>
        )}
        {onMoveToSideboard && (
          <button
            type="button"
            onClick={() => onMoveToSideboard(card.id)}
            aria-label={tCard("moveNamedToSideboard", { name })}
            title={t("toSideboard")}
            className={DIMMED_ROW_ICON_BUTTON_CLASS}
          >
            <Layers className="h-3 w-3" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          onClick={() => onRemoveCard(card.id)}
          aria-label={tCard("removeNamed", { name })}
          className={cn(DIMMED_ROW_ICON_BUTTON_CLASS, "hover:text-red-400")}
        >
          <X className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>
    </td>
  );
}

/** One line of the table. */
export function DeckTableRow(props: DeckTableRowProps) {
  const { card, columns, picking } = props;
  const gestures = useCardPickGestures(picking, card.id);
  return (
    <tr
      data-deck-card={card.id}
      {...gestures}
      className={cn(
        "group",
        HOLDABLE_CARD_CLASS,
        picking.isOn && "select-none"
      )}
    >
      <DeckTableNameCell {...props} />
      {columns.map((column) => (
        <td
          key={column}
          className={cn(
            TABLE_CELL_CLASS,
            isFigureColumn(column) && "text-right tabular-nums",
            // Centred: a lone figure stands under the ones between − and +.
            column === "quantity" && "text-center [&>fieldset]:justify-center"
          )}
        >
          {columnContent(column, props)}
        </td>
      ))}
      <MovesCell {...props} />
    </tr>
  );
}
