"use client";
/**
 * Why a step of a review was not stored, in the player's words.
 *
 * Deck building (ui), loaded with `BuildScreen`.
 *
 * @module builder/builds/use-review-failure-text
 */
import { useTranslations } from "next-intl";
import type { BuildSavingFailure } from "@/lib/deck/builds/build-editor";

/** @returns the sentence for a failure */
export function useReviewFailureText(): (
  failure: BuildSavingFailure
) => string {
  const t = useTranslations("builder.builds");
  return (failure) => {
    switch (failure) {
      case "signedOut":
      case "tooMany":
        return t(`dialog.${failure}`);
      case "noAnswer":
      case "mainChanged":
      case "refused":
      case "gone":
        return t(`review.${failure}`);
      default: {
        const unknown: never = failure;
        return unknown;
      }
    }
  };
}
