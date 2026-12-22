"use client";
/**
 * The command zone at the top of the editor grid: one tile for the commander
 * (CR 903.3), the second commander of a partner pair (CR 702.124a) and the
 * companion (CR 702.139a), above the groups of the 99.
 *
 * @module deck/GridCommandZone
 */
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CardImage } from "@/components/card/CardImage";
import { CommandZoneRemoveButton } from "@/components/deck/CommandZoneRemoveButton";
import { gridColsClass } from "@/components/deck/grid-cols";
import { cn } from "@/components/ui/utils";
import { isCompanionOutsideColorIdentity } from "@/lib/deck/color-identity";
import type { Deck, DeckCard } from "@/lib/deck/types";

interface CommandZoneTileProps {
  readonly card: DeckCard;
  /** What names the card's place: "CMD" or "COMP". */
  readonly badge: ReactNode;
  readonly removeLabel: string;
  readonly onRemove: () => void;
  readonly onCardClick?: (card: DeckCard) => void;
  readonly imageClassName?: string;
}

function CommandZoneTile({
  card,
  badge,
  removeLabel,
  onRemove,
  onCardClick,
  imageClassName,
}: CommandZoneTileProps) {
  return (
    <div className="group/card relative">
      <CardImage
        imageUri={card.imageUri}
        largeUri={card.imageUri}
        name={card.name}
        manaCost={card.manaCost}
        cmc={card.cmc}
        showOverlay={!card.cardFaces}
        zoomOnHover={false}
        className={cn("w-full cursor-pointer", imageClassName)}
        onClick={() => onCardClick?.(card)}
        cardFaces={card.cardFaces}
        isFlexibleLand={card.isFlexibleLand}
      />
      {badge}
      <CommandZoneRemoveButton label={removeLabel} onRemove={onRemove} />
    </div>
  );
}

interface GridCommandZoneProps {
  readonly deck: Deck;
  /** Cards per row, as the groups below. */
  readonly gridCols: number;
  readonly onCardClick?: (card: DeckCard) => void;
  readonly clearCommander: () => void;
  readonly setPartner: (partner: null) => void;
  readonly clearCompanion: () => void;
}

/** The command zone's tiles; renders nothing while the zone is empty. */
export function GridCommandZone({
  deck,
  gridCols,
  onCardClick,
  clearCommander,
  setPartner,
  clearCompanion,
}: GridCommandZoneProps) {
  const t = useTranslations("builder");
  const { commander, partner, companion } = deck;
  if (!commander && !partner && !companion) return null;

  const commanderBadge = (
    <p className="h-7 px-1 text-xs leading-7 text-[var(--text-secondary)]">
      {t("badges.cmd")}
    </p>
  );
  const companionViolation = isCompanionOutsideColorIdentity(deck);
  return (
    <div className={gridColsClass(gridCols)}>
      {commander && (
        <CommandZoneTile
          card={commander}
          badge={commanderBadge}
          removeLabel={t("actions.removeCommander")}
          onRemove={clearCommander}
          onCardClick={onCardClick}
        />
      )}
      {partner && partner.name !== commander?.name && (
        <CommandZoneTile
          card={partner}
          badge={commanderBadge}
          removeLabel={t("actions.removePartner")}
          onRemove={() => setPartner(null)}
          onCardClick={onCardClick}
        />
      )}
      {companion && (
        <CommandZoneTile
          card={companion}
          badge={
            <div
              className={cn(
                "absolute bottom-1 left-1 rounded px-1 text-[0.6875rem] font-bold leading-tight text-black",
                companionViolation ? "bg-red-500/90" : "bg-teal-500/90"
              )}
            >
              {t("badges.comp")}
            </div>
          }
          removeLabel={t("actions.removeCompanion")}
          onRemove={clearCompanion}
          onCardClick={onCardClick}
          imageClassName={cn(
            "rounded-[4%] ring-2",
            companionViolation
              ? "opacity-70 ring-red-500/70 hover:opacity-100"
              : "ring-teal-400/75"
          )}
        />
      )}
    </div>
  );
}
