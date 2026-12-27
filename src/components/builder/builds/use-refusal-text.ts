"use client";
/**
 * Why a build does not take an edit, in the player's words.
 *
 * Deck building (ui), loaded with `BuildScreen`.
 *
 * @module builder/builds/use-refusal-text
 */
import { useCallback } from "react";
import { useTranslations } from "next-intl";
import type {
  BuildEditRefusal,
  RefusedEdit,
} from "@/lib/deck/builds/build-edit";
import { MAX_CHANGES_PER_BUILD } from "@/lib/deck/builds/build-limits";
import { COMMAND_SLOTS } from "@/lib/deck/bulk-edit-command-zone";

const REFUSALS = {
  "copy-limit": "copyLimit",
  "no-such-card": "noSuchCard",
  held: "held",
  "too-many-changes": "tooManyChanges",
  "no-pair": "noPair",
  "no-companion": "noCompanion",
} as const satisfies Record<BuildEditRefusal, string>;

/** @returns what a refusal is about: a card's name, or its slot in the player's language */
export function useEditSubject(): (subject: string) => string {
  const t = useTranslations("builder.builds.slots");
  return useCallback(
    (subject) => {
      const slot = COMMAND_SLOTS.find((id) => id === subject);
      return slot ? t(slot) : subject;
    },
    [t]
  );
}

/** @returns the sentence for a refusal; its identity holds while the language does */
export function useRefusalText(): (refused: RefusedEdit) => string {
  const t = useTranslations("builder.builds.refused");
  const nameOf = useEditSubject();
  return useCallback(
    ({ reason, subject }) =>
      t(REFUSALS[reason], {
        name: nameOf(subject),
        limit: MAX_CHANGES_PER_BUILD,
      }),
    [t, nameOf]
  );
}
