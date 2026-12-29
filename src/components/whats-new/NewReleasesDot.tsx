"use client";
/**
 * The dot of the link to the release notes when something is new for the
 * signed-in player (I-52 requirement 1.8).
 *
 * Site context, ui. Not a colour alone: a shape for the eye, words for a screen
 * reader.
 *
 * @module components/whats-new/NewReleasesDot
 */
import { useTranslations } from "next-intl";
import { useHasNewReleases } from "./use-release-marks";

/** Goes inside the link, after its words. Nothing when nothing is new. */
export function NewReleasesDot() {
  const t = useTranslations("whatsNew.mark");
  if (!useHasNewReleases()) return null;
  return (
    <>
      <span
        aria-hidden="true"
        data-testid="new-releases-dot"
        className="ml-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--tone-info)]"
      />
      <span className="sr-only"> ({t("somethingNew")})</span>
    </>
  );
}
