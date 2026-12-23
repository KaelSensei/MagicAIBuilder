"use client";
/**
 * The title band of a card of the stacks, the part no other card ever covers:
 * its copies, its name, its warnings, its drag grip and the button of its
 * actions (I-37 requirement 2.4).
 *
 * Deck building (ui), loaded with `StacksView`. The text is the page's own, not
 * the one printed on the image: it reads at any column width, in the player's
 * language, and before any image is there.
 *
 * @module deck/StackCardBand
 */
import { AlertTriangle, Ban, ChevronDown, GripVertical } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import { cn } from "@/components/ui/utils";
import type { DeckCard } from "@/lib/deck/types";

/** The height of a title band: 28 px, and a 44 px target under a finger. */
export const BAND_HEIGHT = "h-7 [@media(pointer:coarse)]:h-11";

const BAND_BUTTON_CLASS =
  "relative z-[2] flex h-full w-6 shrink-0 items-center justify-center text-[var(--text-secondary)] outline-offset-[-2px] hover:text-[var(--text-primary)] [@media(pointer:coarse)]:w-11";

interface StackCardBandProps {
  readonly card: DeckCard;
  /** The card's name in the player's language. */
  readonly name: string;
  readonly isViolation: boolean;
  readonly isRaised: boolean;
  readonly onOpenCard: () => void;
  /** Whether no card covers the image, so that a press on it opens the card too. */
  readonly isImagePressable: boolean;
  /** Whether the band leaves room at its start for the selection's box. */
  readonly hasBox: boolean;
  /** What drags the card: dnd-kit's attributes and listeners. */
  readonly grip: ComponentProps<"button">;
  /** The button of the card's actions. */
  readonly actionsButton: ComponentProps<"button">;
}

/** A warning's icon, with its words for a screen reader and on hover. */
function BandWarning({
  icon: Icon,
  label,
}: {
  readonly icon: typeof Ban;
  readonly label: string;
}) {
  return (
    <span title={label} className="relative z-[2] shrink-0 text-red-400">
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

/**
 * What drags the card, by mouse, keyboard or finger. The band has it for a
 * mouse; under a finger, where its 44 px would take the name's place, it stands
 * among the open actions.
 */
export function StackCardGrip({
  cardName,
  grip,
  className,
}: Pick<StackCardBandProps, "grip"> & {
  readonly cardName: string;
  readonly className: string;
}) {
  const t = useTranslations("builder.actions");
  return (
    <button
      type="button"
      aria-label={t("dragToZone", { name: cardName })}
      {...grip}
      className={cn("cursor-grab touch-none", className)}
    >
      <GripVertical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    </button>
  );
}

/** The copies and the name, which open the card. */
function CardTitle({
  card,
  name,
  onOpenCard,
  isImagePressable,
}: Pick<
  StackCardBandProps,
  "card" | "name" | "onOpenCard" | "isImagePressable"
>) {
  return (
    <button
      type="button"
      onClick={onOpenCard}
      className={cn(
        "flex h-full min-w-0 flex-1 items-center gap-1.5 pl-1 text-left text-xs text-[var(--text-primary)] outline-offset-[-2px]",
        isImagePressable && "after:absolute after:inset-0 after:z-[1]"
      )}
    >
      <span className="min-w-5 shrink-0 rounded bg-[var(--surface-hover)] px-1 text-center font-medium tabular-nums">
        {card.quantity}
      </span>{" "}
      <span
        title={name}
        className="truncate [@media(pointer:coarse)]:line-clamp-2 [@media(pointer:coarse)]:leading-tight [@media(pointer:coarse)]:wrap-anywhere [@media(pointer:coarse)]:whitespace-normal"
      >
        {name}
      </span>
    </button>
  );
}

/** The band of one card. */
export function StackCardBand({
  card,
  name,
  isViolation,
  isRaised,
  onOpenCard,
  isImagePressable,
  hasBox,
  grip,
  actionsButton,
}: StackCardBandProps) {
  const t = useTranslations("builder");
  const tCard = useTranslations("card");
  return (
    <div
      className={cn(
        "pointer-events-auto flex items-center",
        BAND_HEIGHT,
        hasBox && "pl-7"
      )}
    >
      <CardTitle
        card={card}
        name={name}
        onOpenCard={onOpenCard}
        isImagePressable={isImagePressable}
      />
      {isViolation && (
        <BandWarning icon={AlertTriangle} label={t("colorIdentityViolation")} />
      )}
      {card.isBanned && <BandWarning icon={Ban} label={tCard("banned")} />}
      <StackCardGrip
        cardName={card.name}
        grip={grip}
        className={cn(
          BAND_BUTTON_CLASS,
          "[@media(pointer:coarse)]:hidden",
          // At rest it leaves its width to the name; its focus raises the card.
          !isRaised && "w-0 overflow-hidden"
        )}
      />
      <button
        type="button"
        aria-label={tCard("rowActionsNamed", { name: card.name })}
        {...actionsButton}
        className={BAND_BUTTON_CLASS}
      >
        <ChevronDown
          className="h-3.5 w-3.5 in-aria-expanded:rotate-180"
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
