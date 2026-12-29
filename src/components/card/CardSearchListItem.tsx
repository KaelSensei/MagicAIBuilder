"use client";
// List view row for search results
import { useId } from "react";
import { motion } from "@/components/ui/motion";
import { useTranslations } from "next-intl";
import { ChevronRight } from "lucide-react";
import { cn } from "@/components/ui/utils";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { DraggableCard } from "./DraggableCard";
import { SearchZoneMenu } from "./SearchZoneMenu";
import { SEARCH_PRESS_KEYS, type SearchPress } from "./search-press";
import { CollectionBadge } from "@/components/collection/CollectionBadge";
import type { DeckZone } from "@/lib/deck/types";

interface CardSearchListItemProps {
  readonly card: ScryfallCard;
  readonly onClick?: (card: ScryfallCard) => void;
  /** What a press on the row does, which its description says; the printings by default. */
  readonly press?: SearchPress;
  readonly draggable?: boolean;
  readonly className?: string;
  readonly onAddToMaybeboard?: (card: ScryfallCard) => void;
  /** Adds the card; resolves `false` when the deck refused it. */
  readonly onAddToZone?: (
    card: ScryfallCard,
    zone: DeckZone
  ) => Promise<boolean>;
  /** Copies already in each zone, shown on the zone menu. */
  readonly zoneCounts?: Readonly<Record<DeckZone, number>>;
  readonly isInMaybeboard?: boolean;
}

function ListItemContent({
  card,
  onClick,
  press,
  onAddToMaybeboard: _onAddToMaybeboard,
  isInMaybeboard: _isInMaybeboard,
}: {
  readonly card: ScryfallCard;
  readonly onClick?: (card: ScryfallCard) => void;
  readonly press: SearchPress;
  readonly onAddToMaybeboard?: (card: ScryfallCard) => void;
  readonly isInMaybeboard?: boolean;
}) {
  const t = useTranslations("card");
  const pressId = useId();
  return (
    <motion.button
      type="button"
      className={cn(
        "flex w-full items-center gap-2 px-3 py-2 rounded hover:bg-[var(--surface-hover)] group transition-colors cursor-pointer"
      )}
      onClick={() => onClick?.(card)}
      aria-describedby={pressId}
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
    >
      <span className="flex-1 text-sm truncate text-[var(--text-primary)]">
        {card.name}
      </span>
      <CollectionBadge scryfallId={card.id} compact className="shrink-0" />
      <span className="text-xs text-[var(--text-secondary)] shrink-0">
        {card.cmc > 0 ? card.cmc : "—"}
      </span>

      <span id={pressId} hidden>
        {t(SEARCH_PRESS_KEYS[press], { name: card.name })}
      </span>

      {/* The row opens; the "+" beside it adds. Always shown on touch, revealed by hover or focus where the device can hover (I-117 6.2) */}
      <ChevronRight
        aria-hidden="true"
        className="w-3.5 h-3.5 text-[var(--text-secondary)] opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-visible:opacity-100 shrink-0 transition-opacity"
      />
    </motion.button>
  );
}

export function CardSearchListItem({
  card,
  onClick,
  press = "printing",
  onAddToMaybeboard,
  onAddToZone,
  zoneCounts,
  isInMaybeboard = false,
  draggable = false,
  className,
}: CardSearchListItemProps) {
  const row = (
    <ListItemContent
      card={card}
      onClick={onClick}
      press={press}
      onAddToMaybeboard={onAddToMaybeboard}
      isInMaybeboard={isInMaybeboard}
    />
  );
  const menu = onAddToZone ? (
    <div className="shrink-0 pr-2">
      <SearchZoneMenu
        card={card}
        onAddToZone={onAddToZone}
        zoneCounts={zoneCounts}
        placement="row"
      />
    </div>
  ) : null;

  if (draggable) {
    return (
      <div className={cn("flex items-center", className)}>
        <div className="min-w-0 flex-1">
          <DraggableCard card={card}>{row}</DraggableCard>
        </div>
        {menu}
      </div>
    );
  }
  return (
    <div className={cn("flex items-center", className)}>
      <div className="min-w-0 flex-1">{row}</div>
      {menu}
    </div>
  );
}
