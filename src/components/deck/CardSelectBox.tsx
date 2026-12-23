"use client";
/**
 * The boxes that pick a card for a zone's bulk actions, in a grid tile and in a
 * list row of the deck editor: one a hover reveals beside the card's other
 * controls (Sideboard and Considering), and one always shown, whose target is
 * as large as its place (the main deck, while the player selects).
 *
 * One name, its state in `aria-pressed` (WAI-ARIA APG, button pattern,
 * https://www.w3.org/WAI/ARIA/apg/patterns/button/, read 2026-12-04).
 *
 * @module deck/CardSelectBox
 */
import { useTranslations } from "next-intl";
import { cn } from "@/components/ui/utils";

/**
 * 24 px, and 32 px on a touch screen, as the zone's remove buttons (WCAG 2.2
 * SC 2.5.8, https://www.w3.org/TR/WCAG22/#target-size-minimum, read 2026-12-04).
 */
const SELECT_BOX_CLASS =
  "flex h-6 w-6 [@media(hover:none)]:h-8 [@media(hover:none)]:w-8 items-center justify-center rounded border-2 transition-all";

/**
 * An unpressed box is hidden at rest and shows on keyboard focus and on
 * screens without hover, where a box revealed by hover alone never appears
 * (WCAG 2.2 SC 2.4.7, https://www.w3.org/TR/WCAG22/#focus-visible, read
 * 2026-12-04). The caller adds how the card's hover reveals it.
 */
const UNPRESSED_SELECT_BOX_CLASS =
  "opacity-0 focus-visible:opacity-100 [@media(hover:none)]:opacity-100";

/** The colours of a box whose card is ticked. */
const PRESSED_SELECT_BOX_CLASS = "border-[var(--accent)] bg-[var(--accent)]";

function CheckMark() {
  return (
    <span className="text-[var(--on-accent)] text-xs font-bold leading-none">
      ✓
    </span>
  );
}

interface CardSelectBoxProps {
  readonly cardName: string;
  readonly isSelected: boolean;
  /** Called with whether Shift was held, which extends the selection. */
  readonly onToggle: (extend: boolean) => void;
  /** Where the box sits. */
  readonly className?: string;
  /** The colours of an unpressed box, and the hover that reveals it. */
  readonly unpressedClassName: string;
}

/** The toggle button, named after its card in the player's language. */
export function CardSelectBox({
  cardName,
  isSelected,
  onToggle,
  className,
  unpressedClassName,
}: CardSelectBoxProps) {
  const t = useTranslations("builder");
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onToggle(event.shiftKey);
      }}
      className={cn(
        SELECT_BOX_CLASS,
        className,
        isSelected
          ? [PRESSED_SELECT_BOX_CLASS, "opacity-100"]
          : [UNPRESSED_SELECT_BOX_CLASS, unpressedClassName]
      )}
      aria-label={t("actions.selectCard", { name: cardName })}
      aria-pressed={isSelected}
    >
      {isSelected && <CheckMark />}
    </button>
  );
}

interface CardPickButtonProps {
  readonly cardName: string;
  readonly isSelected: boolean;
  readonly onToggle: () => void;
  /** Where the button sits and how large it is; its box stays 24 px. */
  readonly className: string;
  /** The colours of an unpressed box. */
  readonly unpressedClassName: string;
}

/** The always shown toggle button, named after its card in the player's language. */
export function CardPickButton({
  cardName,
  isSelected,
  onToggle,
  className,
  unpressedClassName,
}: CardPickButtonProps) {
  const t = useTranslations("builder");
  return (
    <button
      type="button"
      onClick={onToggle}
      className={className}
      aria-label={t("actions.selectCard", { name: cardName })}
      aria-pressed={isSelected}
    >
      <span
        className={cn(
          "flex h-6 w-6 items-center justify-center rounded border-2",
          isSelected ? PRESSED_SELECT_BOX_CLASS : unpressedClassName
        )}
      >
        {isSelected && <CheckMark />}
      </span>
    </button>
  );
}
