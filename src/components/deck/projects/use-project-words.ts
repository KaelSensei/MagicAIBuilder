"use client";
/**
 * The words the project pages share: an identity by its colours, and why something was refused.
 *
 * Deck building context (ui). The colours have the names `/stats` gives them; the site uses no guild
 * name.
 *
 * @module components/deck/projects/use-project-words
 */
import { useFormatter, useTranslations } from "next-intl";
import type { IdentityColor } from "@/lib/deck/player-stats";
import { MAX_PROJECTS } from "@/lib/deck/projects/deck-project";
import type { ProjectRefusal } from "@/lib/deck/projects/project-requests";

/** @returns the words of an identity: "White, Blue", or "Colourless" for none */
export function useIdentityWords(): (
  identity: readonly IdentityColor[]
) => string {
  const t = useTranslations("stats.colors");
  return (identity) =>
    identity.length > 0
      ? identity.map((color) => t(color)).join(", ")
      : t("colorless");
}

/** @returns the names of a deck's commanders in one line, both partners of a pair (CR 702.124) */
export function useCommanderNames(): (names: readonly string[]) => string {
  const format = useFormatter();
  return (names) => format.list(names);
}

/** @returns the sentence for a refusal; the slot is the one it was asked for */
export function useRefusalWords(): (
  refusal: ProjectRefusal,
  slot?: readonly IdentityColor[]
) => string {
  const t = useTranslations("projects.refused");
  const identityWords = useIdentityWords();
  return (refusal, slot = []) => {
    switch (refusal.why) {
      case "full":
        return t("full", { max: MAX_PROJECTS });
      case "commanderDoesNotFit":
        return t("commanderDoesNotFit", {
          identity: identityWords(refusal.identity),
          slot: identityWords(slot),
        });
      default:
        return t(refusal.why);
    }
  };
}
