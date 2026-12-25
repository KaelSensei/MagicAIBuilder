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
import { ColorIdentityViolationLabel } from "@/components/deck/ColorIdentityViolationLabel";
import { CommandZoneRemoveButton } from "@/components/deck/CommandZoneRemoveButton";
import { DeckCardImage } from "@/components/deck/DeckCardImage";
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
  /** The card leaves the commander's colour identity (CR 903.5c), said in words under the tile. */
  readonly isViolation?: boolean;
}

function CommandZoneTile({
  card,
  badge,
  removeLabel,
  onRemove,
  onCardClick,
  imageClassName,
  isViolation = false,
}: CommandZoneTileProps) {
  return (
    <div data-deck-card={card.id} className="group/card relative">
      {/* Wraps the image alone, so the badge lands on the art whatever shows under it. */}
      <div className="relative">
        <DeckCardImage
          card={card}
          onCardClick={onCardClick}
          className={imageClassName}
        />
        {badge}
      </div>
      <CommandZoneRemoveButton label={removeLabel} onRemove={onRemove} />
      <ColorIdentityViolationLabel
        isViolation={isViolation}
        className="mt-1 block whitespace-normal text-center text-clip"
      />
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
            <div className="absolute bottom-1 left-1 rounded bg-teal-500/90 px-1 text-[0.6875rem] font-bold leading-tight text-black">
              {t("badges.comp")}
            </div>
          }
          removeLabel={t("actions.removeCompanion")}
          onRemove={clearCompanion}
          onCardClick={onCardClick}
          isViolation={companionViolation}
          imageClassName={cn(
            "rounded-[4%] ring-2",
            companionViolation
              ? "opacity-70 ring-[var(--tone-danger)] hover:opacity-100"
              : "ring-teal-400/75"
          )}
        />
      )}
    </div>
  );
}
