"use client";
/**
 * Which of two similar decks keeps the build.
 *
 * Deck building (ui), loaded with `SimilarDecksDialog`.
 *
 * @module deck/similar-decks/KeptDeckChoice
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import { FIELD_LABEL } from "@/components/builder/builds/field-label";
import type { FoundPair } from "@/lib/deck/builds/find-near-duplicates";

/** Props of {@link KeptDeckChoice}. */
export interface KeptDeckChoiceProps {
  readonly decks: FoundPair["decks"];
  readonly keptId: string;
  readonly onKeep: (deckId: string) => void;
  readonly isDisabled: boolean;
}

/** One of the two is always chosen. */
export function KeptDeckChoice({
  decks,
  keptId,
  onKeep,
  isDisabled,
}: KeptDeckChoiceProps) {
  const t = useTranslations("deck.similar");
  const id = useId();
  return (
    <fieldset disabled={isDisabled}>
      <legend className={FIELD_LABEL}>{t("which")}</legend>
      {decks.map((deck) => (
        <label
          key={deck.id}
          className="flex min-h-9 cursor-pointer items-center gap-2 [overflow-wrap:anywhere] [@media(pointer:coarse)]:min-h-11"
        >
          <input
            type="radio"
            name={id}
            checked={deck.id === keptId}
            onChange={() => onKeep(deck.id)}
            className="h-4 w-4 shrink-0 accent-[var(--accent)]"
          />
          <span className="min-w-0">{deck.name}</span>
        </label>
      ))}
    </fieldset>
  );
}
