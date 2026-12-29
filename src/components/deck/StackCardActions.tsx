"use client";
/**
 * The open actions of a card of the stacks: the controls the grid's tile shows
 * around its image, under the same names.
 *
 * Deck building (ui), loaded with `StacksView`. They lie over the top of the
 * card's own image, right under the button that opened them, and scroll inside
 * it when a long note needs the room, so no other card moves.
 *
 * @module deck/StackCardActions
 */
import { Bookmark, Layers, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import { useLocalizedDeckName } from "@/components/card/LocalizedDeckTextContext";
import { CardCategorySelect } from "@/components/deck/CardCategorySelect";
import { ColorIdentityViolationLabel } from "@/components/deck/ColorIdentityViolationLabel";
import { RulebreakerAdmissionNote } from "@/components/deck/RulebreakerAdmissionNote";
import { StackCardGrip } from "@/components/deck/StackCardBand";
import { cn } from "@/components/ui/utils";
import type { CardCategory, DeckCard } from "@/lib/deck/types";
import type { RulebreakerAdmission } from "@/modules/format-rules";

/** What the editor changes on a card, as the grid's tile offers it. */
export interface StackCardChanges {
  readonly onRemoveCard: (id: string) => void;
  readonly onMoveToMaybeboard?: (id: string) => void;
  readonly onMoveToSideboard?: (id: string) => void;
  readonly onChangeCategory?: (id: string, category: CardCategory) => void;
}

interface StackCardActionsProps extends StackCardChanges {
  /** The element's id, which the button that opens it names. */
  readonly id: string;
  readonly card: DeckCard;
  readonly isViolation: boolean;
  /** The rulebreaker commander's admission of this off-identity card, if any. */
  readonly admission?: RulebreakerAdmission;
  /** What drags the card, for a finger. */
  readonly grip: ComponentProps<"button">;
}

/** 32 px high, and a 44 px target under a finger (I-117 requirement 6.1). */
const BUTTON_CLASS =
  "flex h-8 items-center justify-center rounded border border-[var(--line)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] [@media(pointer:coarse)]:h-11";

/** An icon alone, in a square. */
const ACTION_CLASS = cn(BUTTON_CLASS, "w-8 [@media(pointer:coarse)]:w-11");

/** A move, with the name of its zone: the icon alone does not say which (I-64 requirement 4.5). */
const MOVE_CLASS = cn(
  BUTTON_CLASS,
  "min-w-0 gap-1 px-1.5 text-[0.6875rem] [@media(pointer:coarse)]:min-w-11"
);

/** Move, remove and category, with the words of the card's warnings. */
export function StackCardActions({
  id,
  card,
  isViolation,
  admission,
  grip,
  onRemoveCard,
  onMoveToMaybeboard,
  onMoveToSideboard,
  onChangeCategory,
}: StackCardActionsProps) {
  const t = useTranslations("builder");
  const tCard = useTranslations("card");
  const name = useLocalizedDeckName(card.name);
  const removeLabel = t("actions.removeCard", { name });
  return (
    <div
      id={id}
      className="absolute inset-x-0 top-0 z-[2] max-h-full space-y-1.5 overflow-y-auto border-b border-[var(--line)] bg-[var(--surface)] p-1.5"
    >
      <div className="flex flex-wrap justify-between gap-1">
        <button
          type="button"
          onClick={() => onMoveToMaybeboard?.(card.id)}
          aria-label={tCard("moveNamedToMaybeboard", { name })}
          className={MOVE_CLASS}
        >
          <Bookmark className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t("zones.considering")}
        </button>
        <button
          type="button"
          onClick={() => onMoveToSideboard?.(card.id)}
          aria-label={tCard("moveNamedToSideboard", { name })}
          className={MOVE_CLASS}
        >
          <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t("zones.sideboard")}
        </button>
        <button
          type="button"
          onClick={() => onRemoveCard(card.id)}
          aria-label={removeLabel}
          className={cn(ACTION_CLASS, "hover:text-[var(--tone-danger)]")}
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
      <div className="flex gap-1.5">
        {onChangeCategory && (
          <CardCategorySelect
            card={card}
            onChangeCategory={onChangeCategory}
            className="h-8 min-w-0 flex-1 cursor-pointer rounded border border-[var(--border)] bg-[var(--surface)] px-1 text-xs text-[var(--text-primary)] [@media(pointer:coarse)]:h-11"
          />
        )}
        <StackCardGrip
          cardName={name}
          grip={grip}
          className={cn(ACTION_CLASS, "shrink-0 [@media(pointer:fine)]:hidden")}
        />
      </div>
      {/* The title band already says it to a screen reader. */}
      <div aria-hidden="true">
        <ColorIdentityViolationLabel
          isViolation={isViolation}
          className="block text-center"
        />
      </div>
      <RulebreakerAdmissionNote
        admission={admission}
        cardName={name}
        layout="tile"
      />
    </div>
  );
}
