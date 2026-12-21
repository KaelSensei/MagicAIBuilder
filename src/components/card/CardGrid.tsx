"use client";
// Grid display for search results
import { motion } from "framer-motion";
import { useTranslations } from "next-intl";
import { CardImage } from "./CardImage";
import { DraggableCard } from "./DraggableCard";
import { cn } from "@/components/ui/utils";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { getCardImageUri } from "@/lib/scryfall/images";
import { buildCardFaces } from "@/lib/scryfall/faces";
import { isMdfcWithLandBack } from "@/lib/deck/categories";
import type { DeckZone } from "@/lib/deck/types";
import { CollectionBadge } from "@/components/collection/CollectionBadge";
import { QuickAddCollectionButton } from "@/components/collection/QuickAddCollectionButton";
import { SearchZoneMenu } from "@/components/card/SearchZoneMenu";

interface CardGridProps {
  readonly cards: readonly ScryfallCard[];
  readonly onCardClick?: (card: ScryfallCard) => void;
  readonly className?: string;
  readonly emptyMessage?: string;
  readonly draggable?: boolean;
  readonly onAddToMaybeboard?: (card: ScryfallCard) => void;
  /** Adds the card; resolves `false` when the deck refused it. */
  readonly onAddToZone?: (card: ScryfallCard, zone: DeckZone) => Promise<boolean>;
  /** Copies already in each zone, shown on the zone menu. */
  readonly zoneCounts?: Readonly<Record<DeckZone, number>>;
  readonly maybeboardNames?: Set<string>;
}

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.04 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0 },
};

/**
 * Where a tile puts its "Own" quick-add button, and when it shows. Hidden until
 * a pointer hovers the tile, it still shows when a keyboard focuses it and on
 * screens without hover (WCAG 2.2 SC 2.4.7, I-04 accessibility bundle 5).
 */
const QUICK_ADD_ON_TILE =
  "absolute bottom-6 right-1 z-10 opacity-0 group-hover/gridcard:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity";

export function CardGrid({
  cards,
  onCardClick,
  className,
  emptyMessage,
  draggable = false,
  onAddToMaybeboard: _onAddToMaybeboard,
  onAddToZone,
  zoneCounts,
  maybeboardNames: _maybeboardNames,
}: CardGridProps) {
  const t = useTranslations("card");

  if (cards.length === 0) {
    return (
      <div className={cn("flex items-center justify-center h-40 text-[var(--text-secondary)]", className)}>
        {emptyMessage ?? t("noCardsFound")}
      </div>
    );
  }

  return (
    <motion.div
      className={cn("grid grid-cols-2 min-[400px]:grid-cols-3 gap-2 p-2", className)}
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      {cards.map((card) => {
        const dfcFaces = buildCardFaces(card);
        return (
          <motion.div key={card.id} variants={itemVariants} className="relative group/gridcard">
            {draggable ? (
              <DraggableCard card={card}>
                <CardImage
                  imageUri={getCardImageUri(card, "grid")}
                  largeUri={getCardImageUri(card, "display")}
                  name={card.name}
                  manaCost={card.mana_cost}
                  cmc={card.cmc}
                  showOverlay={!dfcFaces}
                  onClick={() => onCardClick?.(card)}
                  cardFaces={dfcFaces}
                  isFlexibleLand={isMdfcWithLandBack(card)}
                />
              </DraggableCard>
            ) : (
              <CardImage
                imageUri={getCardImageUri(card, "grid")}
                largeUri={getCardImageUri(card, "display")}
                name={card.name}
                manaCost={card.mana_cost}
                cmc={card.cmc}
                showOverlay={!dfcFaces}
                onClick={() => onCardClick?.(card)}
                cardFaces={dfcFaces}
                isFlexibleLand={isMdfcWithLandBack(card)}
              />
            )}
            <CollectionBadge
              scryfallId={card.id}
              compact
              className="absolute bottom-6 left-1 z-10"
            />
            <QuickAddCollectionButton card={card} className={QUICK_ADD_ON_TILE} />
            {onAddToZone && (
              <SearchZoneMenu
                card={card}
                onAddToZone={onAddToZone}
                zoneCounts={zoneCounts}
                placement="tile"
              />
            )}
          </motion.div>
        );
      })}
    </motion.div>
  );
}
