"use client";
/**
 * The Stacks view of a deck someone else built (I-37 requirement 2.8): one
 * column of overlapped cards per category, to look at.
 *
 * Deck building (ui), loaded on demand by `ReadOnlyDeckList` on the public deck
 * page and the share page. The stack and its raised card are the builder's
 * (`StackParts`); a card has one control, which opens it, and none that changes
 * the deck.
 *
 * @module deck/ReaderStacksView
 */
import { memo, useRef } from "react";
import {
  GroupHeading,
  type CardGroup,
  type ReadOnlyCard,
} from "@/components/deck/ReadOnlyCardGroups";
import {
  BAND_HEIGHT,
  CardStack,
  StackCardFace,
  StackCardTitle,
  StackColumns,
  StackSlot,
  type StackPlace,
} from "@/components/deck/StackParts";
import { useRaisingCard } from "@/components/deck/use-raising-card";
import { cn } from "@/components/ui/utils";

interface ReaderStackCardProps extends StackPlace {
  readonly card: ReadOnlyCard;
}

/**
 * One card: its title band and, while no other card covers it, its image. A
 * press keeps it up until the next one, which a finger needs, as it does not
 * hover. Memoised: the pointer on one card draws no other again.
 */
const ReaderStackCard = memo(function ReaderStackCard({
  card: { id, name, quantity, imageUri },
  isLast,
  isRaised,
  isOpen,
  send,
}: ReaderStackCardProps) {
  const node = useRef<HTMLLIElement>(null);
  const raising = useRaisingCard({ id, node, isOpen, send });
  const isUncovered = isLast || isOpen;
  return (
    <StackSlot
      ref={node}
      {...raising.handlers}
      isLast={isLast}
      isRaised={isRaised}
      isUncovered={isUncovered}
    >
      <div className={cn("pointer-events-auto flex items-center", BAND_HEIGHT)}>
        <StackCardTitle
          {...raising.actionsButton}
          quantity={quantity}
          name={name}
          isImagePressable={isUncovered}
        />
      </div>
      {(isLast || isRaised) && (
        <StackCardFace
          id={raising.actionsId}
          name={name}
          imageUri={imageUri}
          alt={isOpen ? name : ""}
        />
      )}
    </StackSlot>
  );
});

/** What the page hands to the view. */
export interface ReaderStacksViewProps {
  /** The categories on the page, in its order. */
  readonly groups: readonly CardGroup[];
}

/** The deck in columns of overlapped cards. */
export function ReaderStacksView({ groups }: ReaderStacksViewProps) {
  return (
    <StackColumns>
      {groups.map((group) => (
        <div key={group.id} className="mb-8">
          <GroupHeading group={group} />
          <CardStack
            cards={group.cards}
            renderCard={(card, place) => (
              <ReaderStackCard key={card.id} card={card} {...place} />
            )}
          />
        </div>
      ))}
    </StackColumns>
  );
}
