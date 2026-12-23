"use client";
/**
 * One card of a stack: its title band, always in view, and under it the card's
 * image, drawn only while no other card covers it (I-37 requirement 2.4).
 *
 * Deck building (ui), loaded with `StacksView`. A raised card changes its place
 * in depth and nothing else: its slot keeps its height, so no other card moves,
 * and there is no movement to spare a player who asks for less of it. Its image
 * lets the pointer through to the bands it covers, so that a pointer going down
 * the stack raises each card in turn.
 *
 * @module deck/StackCard
 */
import { useDraggable } from "@dnd-kit/core";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { memo, useState, type Dispatch, type ReactNode } from "react";
import { useLocalizedDeckName } from "@/components/card/LocalizedDeckTextContext";
import type { CardPicking } from "@/components/deck/card-picking";
import { CardPickButton } from "@/components/deck/CardSelectBox";
import { GridCardOwnershipBadge } from "@/components/deck/GridCardOwnershipBadge";
import type { RaiseEvent } from "@/components/deck/raised-card";
import {
  StackCardActions,
  type StackCardChanges,
} from "@/components/deck/StackCardActions";
import { BAND_HEIGHT, StackCardBand } from "@/components/deck/StackCardBand";
import {
  HOLDABLE_CARD_CLASS,
  useCardPickGestures,
} from "@/components/deck/use-card-pick-gestures";
import { useRaisingCard } from "@/components/deck/use-raising-card";
import { cn } from "@/components/ui/utils";
import type { DeckCard } from "@/lib/deck/types";
import { normalizeScryfallImageUrl } from "@/lib/scryfall/images";
import type { RulebreakerAdmission } from "@/modules/format-rules";

/** What the editor does with a card, as the grid's tile offers it. */
export interface StackCardCommands extends StackCardChanges {
  readonly onCardClick?: (card: DeckCard) => void;
  /** The main deck's selection; while the player selects, the band ticks the card. */
  readonly picking: CardPicking;
}

interface StackCardProps extends StackCardCommands {
  readonly card: DeckCard;
  readonly isViolation: boolean;
  /** The rulebreaker commander's admission of this off-identity card, if any. */
  readonly admission?: RulebreakerAdmission;
  /** Whether it is the lowest card of its stack, which none covers. */
  readonly isLast: boolean;
  readonly isRaised: boolean;
  /** Whether its actions are open. */
  readonly isOpen: boolean;
  /** Tells the stack what the player does on the card. */
  readonly send: Dispatch<RaiseEvent>;
}

/**
 * The card's image at the width of its column. Until it is there, and when it is
 * missing or does not load, the card's name shows in its place.
 */
function CardFace({
  name,
  imageUri,
  children,
}: {
  readonly name: string;
  readonly imageUri: string;
  readonly children: ReactNode;
}) {
  const [failedUri, setFailedUri] = useState("");
  return (
    <div className="relative aspect-[488/680]">
      <p
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-center p-3 text-center text-xs text-[var(--text-secondary)]"
      >
        {name}
      </p>
      {imageUri !== failedUri && (
        <Image
          src={normalizeScryfallImageUrl(imageUri)}
          // The band above names the card.
          alt=""
          width={488}
          height={680}
          unoptimized
          onError={() => setFailedUri(imageUri)}
          className="absolute inset-0 h-full w-full rounded-[var(--radius-card)]"
        />
      )}
      {children}
    </div>
  );
}

/**
 * While the player selects cards, the button that ticks this one: its whole
 * band, and its image too when no card covers it.
 */
function StackPickBox({
  card,
  picking,
  isUncovered,
}: Pick<StackCardProps, "card" | "picking"> & {
  readonly isUncovered: boolean;
}) {
  if (!picking.isOn) return null;
  return (
    <CardPickButton
      cardName={card.name}
      isSelected={picking.ids.has(card.id)}
      onToggle={() => picking.toggle(card.id, false)}
      className={cn(
        "pointer-events-auto absolute inset-x-0 top-0 z-[1] flex pl-0.5 outline-offset-[-2px]",
        isUncovered ? "bottom-0 pt-0.5" : ["items-center", BAND_HEIGHT]
      )}
      unpressedClassName="border-[var(--border)] bg-[var(--surface)]"
    />
  );
}

/** One card of a stack. Memoised: the pointer on one card draws no other again. */
export const StackCard = memo(function StackCard({
  card,
  isLast,
  isRaised,
  isOpen,
  send,
  onCardClick,
  picking,
  ...actions
}: StackCardProps) {
  const t = useTranslations("builder.drag");
  const name = useLocalizedDeckName(card.name);
  const { attributes, listeners, setNodeRef, node, isDragging } = useDraggable({
    id: `deck-stack-card-${card.id}`,
    data: { cardId: card.id, sourceCategory: card.category, name },
    attributes: { roleDescription: t("role") },
  });
  const grip = { ...attributes, ...listeners };
  const gestures = useCardPickGestures(picking, card.id);
  const raising = useRaisingCard({ id: card.id, node, isOpen, send });
  const isUncovered = isLast || isOpen;

  return (
    <li
      ref={setNodeRef}
      data-deck-card={card.id}
      {...gestures}
      {...raising.handlers}
      className={cn(
        "relative",
        HOLDABLE_CARD_CLASS,
        !isLast && BAND_HEIGHT,
        isRaised && "z-10",
        picking.isOn && "select-none"
      )}
    >
      <div
        className={cn(
          "rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)]",
          !isLast && "absolute inset-x-0 top-0",
          isRaised && "border-[var(--border)] shadow-[var(--lumen-shadow-md)]",
          // Its band and its box take the pointer back.
          !isUncovered && "pointer-events-none",
          actions.isViolation && "border-red-500/60",
          picking.ids.has(card.id) && "ring-2 ring-inset ring-[var(--accent)]",
          isDragging && "opacity-40"
        )}
      >
        <StackCardBand
          card={card}
          name={name}
          isViolation={actions.isViolation}
          isRaised={isRaised}
          onOpenCard={() => onCardClick?.(card)}
          isImagePressable={isUncovered}
          hasBox={picking.isOn}
          grip={grip}
          actionsButton={raising.actionsButton}
        />
        {(isLast || isRaised) && (
          <CardFace name={name} imageUri={card.imageUri}>
            <GridCardOwnershipBadge card={card} />
            {isOpen && (
              <StackCardActions
                id={raising.actionsId}
                card={card}
                grip={grip}
                {...actions}
              />
            )}
          </CardFace>
        )}
        <StackPickBox card={card} picking={picking} isUncovered={isUncovered} />
      </div>
    </li>
  );
});
