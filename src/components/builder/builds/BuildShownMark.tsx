"use client";
/**
 * The box that shows a build with its deck, or hides it again (I-55 9.1). Private until ticked; the
 * text beside the list says who will see it.
 *
 * Deck building (ui), loaded with `BuildsDialog`.
 *
 * @module builder/builds/BuildShownMark
 */
import { useTranslations } from "next-intl";
import { setDeckBuildVisibility } from "@/lib/db/deck-build-api";
import { BuildMarkBox, type BuildMarkProps } from "./BuildMark";

/** The box and, for a build shown, its address: made from its first name, it is public too. */
export function BuildShownMark({
  deckId,
  build: { id: buildId, name, slug, visibility },
  ...props
}: BuildMarkProps) {
  const t = useTranslations("builder.builds.dialog");
  const isShown = visibility === "withDeck";
  return (
    <div className="w-full">
      <BuildMarkBox
        {...props}
        label={t("shown")}
        accessibleName={t("shownNamed", { name })}
        isMarked={isShown}
        failureText={t("shownFailed")}
        store={(wanted) =>
          setDeckBuildVisibility(
            { deckId, buildId },
            wanted ? "withDeck" : "private"
          )
        }
      />
      {isShown && (
        <p className="text-xs [overflow-wrap:anywhere] text-[var(--text-secondary)]">
          {t("shownAddress", { slug })}
        </p>
      )}
    </div>
  );
}
