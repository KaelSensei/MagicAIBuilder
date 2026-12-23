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
import { useTranslations } from "next-intl";
import { useReducer } from "react";
import { DeckCardGroup } from "@/components/deck/DeckCardGroup";
import {
  NO_RAISED_CARD,
  raiseCard,
  raisedCardId,
} from "@/components/deck/raised-card";
import { StackCard, type StackCardCommands } from "@/components/deck/StackCard";
import type { CardGroup } from "@/lib/deck/sort";
import type { DeckCard } from "@/lib/deck/types";
import type { RulebreakerAdmission } from "@/modules/format-rules";

interface StackProps extends StackCardCommands {
  /** The cards outside the commander's colour identity (CR 903.5c). */
  readonly violationCardIds: ReadonlySet<string>;
  /** The off-identity cards a rulebreaker commander admits (CR 903.5e). */
  readonly admissions: ReadonlyMap<string, RulebreakerAdmission>;
}

/** What the editor hands to the view. */
export interface StacksViewProps extends StackProps {
  readonly deckId: string;
  readonly cardGroups: readonly CardGroup[];
}

/**
 * As many columns as fit, and the next groups under them. A narrow screen, whose
 * player chose the view there, has them side by side in a box of their own that
 * scrolls, so that the page never does.
 */
const COLUMNS_CLASS =
  "grid items-start gap-x-2 md:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] max-md:auto-cols-[9.5rem] max-md:grid-flow-col max-md:overflow-x-auto max-md:overscroll-x-contain";

/** The cards of one group, each over the one before it. */
function Stack({
  cards,
  violationCardIds,
  admissions,
  ...commands
}: StackProps & { readonly cards: readonly DeckCard[] }) {
  const [state, send] = useReducer(raiseCard, NO_RAISED_CARD);
  const raisedId = raisedCardId(state);
  const lastId = cards.at(-1)?.id;
  return (
    <ul className="isolate">
      {cards.map((card) => (
        <StackCard
          key={card.id}
          card={card}
          isViolation={violationCardIds.has(card.id)}
          admission={admissions.get(card.id)}
          isLast={card.id === lastId}
          isRaised={card.id === raisedId}
          isOpen={card.id === state.open}
          send={send}
          {...commands}
        />
      ))}
    </ul>
  );
}

/** The main deck in columns of overlapped cards. */
export function StacksView({ deckId, cardGroups, ...stack }: StacksViewProps) {
  const t = useTranslations("builder.viewMode");
  return (
    // `data-stacks` sets the group headings for a narrow column.
    <section
      aria-label={t("stacksView")}
      data-stacks=""
      className={COLUMNS_CLASS}
    >
      {cardGroups.map((group) => (
        <DeckCardGroup key={group.key} deckId={deckId} group={group}>
          <Stack cards={group.cards} {...stack} />
        </DeckCardGroup>
      ))}
    </section>
  );
}
