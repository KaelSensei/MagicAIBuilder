"use client";
/**
 * The round button at the end of an AI suggestion row that ignores the
 * suggested card: the list hides it until the player shows the ignored
 * suggestions again.
 *
 * Deck-building context, AI copilot surface. The button shows only a cross,
 * so its name names the card ("Ignore Sol Ring"), as the Add button beside it
 * does (`SuggestionPickButton`). One shared name on every row ("Ignore
 * suggestion") told a screen reader nothing about which card each button
 * ignores (I-04, AC-04-08; WCAG 2.2 SC 2.4.6 and 4.1.2). The name doubles as
 * its hover tooltip.
 *
 * @module deck/SuggestionIgnoreButton
 */
import { X } from "lucide-react";
import { useTranslations } from "next-intl";

/** What an Ignore button names and does. */
export interface SuggestionIgnoreButtonProps {
  /** The suggested card's name, as the suggestion gives it: "Sol Ring". */
  readonly cardName: string;
  /** Its box, shape and colours. */
  readonly className: string;
  /** Ignores the suggestion. */
  readonly onIgnore: () => void;
}

/**
 * A button that ignores one AI suggestion, named after its card in the
 * player's language (`deck.ai.ignoreCard`).
 */
export function SuggestionIgnoreButton({
  cardName,
  className,
  onIgnore,
}: SuggestionIgnoreButtonProps) {
  const t = useTranslations("deck");
  const label = t("ai.ignoreCard", { name: cardName });
  return (
    <button
      type="button"
      onClick={onIgnore}
      aria-label={label}
      title={label}
      className={className}
    >
      <X aria-hidden="true" className="w-2.5 h-2.5" />
    </button>
  );
}
