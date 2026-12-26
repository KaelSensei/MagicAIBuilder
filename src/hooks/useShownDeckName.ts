/**
 * The name a deck goes by on the page.
 *
 * The browser's guest deck is stored under one name in every language until its
 * player types another. That default is worded here, where it is shown, so
 * decks stored before keep working and follow a change of language.
 *
 * @module hooks/useShownDeckName
 */
import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { DEFAULT_GUEST_DECK_NAME } from "@/lib/deck/guest-deck";

/** @returns the words for a stored name: the player's own, unchanged, or the default's in their language */
export function useShownDeckName(): (storedName: string) => string {
  const t = useTranslations("deck.guest");
  return useCallback(
    (storedName) =>
      storedName === DEFAULT_GUEST_DECK_NAME ? t("defaultName") : storedName,
    [t]
  );
}
