"use client";
/**
 * The Stacks view of the main deck (I-37 requirements 2.4 and 2.7): one column
 * per group, whose cards overlap so that each one's title band shows and a
 * hundred cards read at a glance.
 *
 * Deck building (ui), loaded on demand by `StacksViewSlot`. The groups, their
 * order and what the filter leaves of them come from the editor, and their
 * heading, fold and drop target are `DeckCardGroup`'s, as in the list and the
 * grid. The images are few: the lowest card of each stack, and the raised one.
 *
 * @module deck/StacksView
 */
import { DeckCardGroup } from "@/components/deck/DeckCardGroup";
import { StackCard, type StackCardCommands } from "@/components/deck/StackCard";
import { CardStack, StackColumns } from "@/components/deck/StackParts";
import type { CardGroup } from "@/lib/deck/sort";
import type { RulebreakerAdmission } from "@/modules/format-rules";

/** What the editor hands to the view. */
export interface StacksViewProps extends StackCardCommands {
  readonly deckId: string;
  readonly cardGroups: readonly CardGroup[];
  /** The cards outside the commander's colour identity (CR 903.5c). */
  readonly violationCardIds: ReadonlySet<string>;
  /** The off-identity cards a rulebreaker commander admits (CR 903.5e). */
  readonly admissions: ReadonlyMap<string, RulebreakerAdmission>;
}

/** The main deck in columns of overlapped cards. */
export function StacksView({
  deckId,
  cardGroups,
  violationCardIds,
  admissions,
  ...commands
}: StacksViewProps) {
  return (
    <StackColumns>
      {cardGroups.map((group) => (
        <DeckCardGroup key={group.key} deckId={deckId} group={group}>
          <CardStack
            cards={group.cards}
            renderCard={(card, place) => (
              <StackCard
                key={card.id}
                card={card}
                isViolation={violationCardIds.has(card.id)}
                admission={admissions.get(card.id)}
                {...place}
                {...commands}
              />
            )}
          />
        </DeckCardGroup>
      ))}
    </StackColumns>
  );
}
