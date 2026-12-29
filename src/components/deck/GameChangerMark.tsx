"use client";
/**
 * The "GC" mark of a Game Changer in a deck a reader sees, and the line that
 * says once what it means: a hover title would hide it from touch and keyboard
 * (I-64 requirement 4.5).
 *
 * Deck building (ui), for the lines of `ReadOnlyDeckList`. Not responsible
 * for which cards are Game Changers (`game-changer-mark`).
 *
 * @module deck/GameChangerMark
 */
import { useTranslations } from "next-intl";

/** "GC" to the eye, "Game Changer" to a screen reader. */
export function GameChangerMark() {
  const t = useTranslations("deck.card");
  return (
    <span className="relative shrink-0 rounded-[0.1875rem] border border-[var(--border)] px-1 text-[0.6875rem] leading-4 text-[var(--text-secondary)]">
      <span aria-hidden="true">GC</span>
      <span className="sr-only">{t("gameChanger")}</span>
    </span>
  );
}

/** What the mark means, under a list where at least one card has it. */
export function GameChangerNote() {
  const t = useTranslations("deck.card");
  return (
    <p className="text-xs text-[var(--text-secondary)]">
      {t("gameChangerNote")}
    </p>
  );
}
