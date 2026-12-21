"use client";
/**
 * The controls of the Mana base check's "not needed on curve" choice (I-58 requirement 3.3): the
 * button that skips a colour's driver, the skipped cards with a button each to count them again,
 * and the note that says the choice is not saved, with the words a screen reader hears.
 *
 * The choice itself is `useCardsNotOnCurve`'s; what it changes is worked out by
 * `lib/deck/colour-source-targets.ts`.
 *
 * @module components/deck/ManaBaseNotOnCurve
 */
import { useTranslations } from "next-intl";

import { NOTE_CLASS } from "./ManaBaseReferences";
import type { LastCurveChoice } from "./use-cards-not-on-curve";

const MESSAGES = "deck.manaBaseCheck.sourceTargets.notOnCurve";

/** A text button at least 24 px tall (WCAG 2.2 SC 2.5.8), in the notes' small print. */
const BUTTON_CLASS =
  "min-h-6 text-left text-[10px] text-[var(--accent-text)] underline underline-offset-2 hover:text-[var(--text-primary)]";

/**
 * The button that skips a colour's driver, so the next card drives.
 *
 * @param props.driver - the driver's name
 * @param props.onSkip - called with the driver's name
 */
export function SkipDriverButton({
  driver,
  onSkip,
}: {
  readonly driver: string;
  readonly onSkip: (card: string) => void;
}) {
  const t = useTranslations(MESSAGES);
  return (
    <button
      type="button"
      className={BUTTON_CLASS}
      onClick={() => onSkip(driver)}
    >
      {t("skip", { driver })}
    </button>
  );
}

/**
 * One colour's skipped cards, each with a button to count it again. Nothing when none is skipped.
 *
 * @param props.cards - the skipped cards' names
 * @param props.onCountAgain - called with the card's name
 */
export function SkippedCards({
  cards,
  onCountAgain,
}: {
  readonly cards: readonly string[];
  readonly onCountAgain: (card: string) => void;
}) {
  const t = useTranslations(MESSAGES);
  if (cards.length === 0) return null;
  return (
    <div className={NOTE_CLASS}>
      <p>{t("skipped")}</p>
      <ul>
        {cards.map((card) => (
          <li key={card}>
            <button
              type="button"
              className={BUTTON_CLASS}
              onClick={() => onCountAgain(card)}
            >
              {t("countAgain", { card })}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Says the choice is not saved while a card is skipped, and tells a screen reader what the last
 * button changed. The status region is always there, so its first words are announced.
 *
 * @param props.skipping - whether a card of the deck is skipped
 * @param props.lastChoice - the player's last choice, or null before the first one
 */
export function NotOnCurveNote({
  skipping,
  lastChoice,
}: {
  readonly skipping: boolean;
  readonly lastChoice: LastCurveChoice | null;
}) {
  const t = useTranslations(MESSAGES);
  return (
    <>
      <output className="sr-only">
        {lastChoice &&
          t(lastChoice.skipped ? "announceSkipped" : "announceCounted", {
            card: lastChoice.card,
          })}
      </output>
      {skipping && <p className={NOTE_CLASS}>{t("notSaved")}</p>}
    </>
  );
}
