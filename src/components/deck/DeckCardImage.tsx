"use client";
/**
 * A card's image on a tile of the deck: the command zone, the main deck's grid
 * and the side zones. A press opens the choice of the card's printing.
 *
 * Deck building (ui). A screen reader hears that action, in the player's
 * language, with the name the editor's lists show for the card (I-04 AC-04-07
 * and AC-04-08).
 *
 * @module deck/DeckCardImage
 */
import { useTranslations } from "next-intl";
import { CardImage } from "@/components/card/CardImage";
import {
  useLocalizedDeckName,
  useLocalizedFaces,
} from "@/components/card/LocalizedDeckTextContext";
import { cn } from "@/components/ui/utils";
import type { DeckCard } from "@/lib/deck/types";

interface DeckCardImageProps {
  readonly card: DeckCard;
  /** Opens the choice of the card's printing. */
  readonly onCardClick?: (card: DeckCard) => void;
  readonly className?: string;
}

/** The image, at the width of its tile. */
export function DeckCardImage({
  card,
  onCardClick,
  className,
}: DeckCardImageProps) {
  const t = useTranslations("card");
  const name = useLocalizedDeckName(card.name);
  const faces = useLocalizedFaces(card);
  return (
    <CardImage
      imageUri={card.imageUri}
      largeUri={card.imageUri}
      name={card.name}
      manaCost={card.manaCost}
      cmc={card.cmc}
      showOverlay={!card.cardFaces}
      zoomOnHover={false}
      className={cn("w-full cursor-pointer", className)}
      onClick={() => onCardClick?.(card)}
      // The whole card's name on either face: the choice is for both.
      actionName={() => t("changePrintingNamed", { name })}
      cardFaces={faces}
      isFlexibleLand={card.isFlexibleLand}
    />
  );
}
