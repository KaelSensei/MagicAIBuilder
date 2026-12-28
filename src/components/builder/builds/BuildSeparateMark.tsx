"use client";
/**
 * The box that marks a build as assembled separately: its copies then add to the deck's (I-55 8.2).
 *
 * Deck building (ui), loaded with `BuildsDialog`.
 *
 * @module builder/builds/BuildSeparateMark
 */
import { useTranslations } from "next-intl";
import { markDeckBuildSeparate } from "@/lib/db/deck-build-api";
import { BuildMarkBox, type BuildMarkProps } from "./BuildMark";

/** The box, on a line of its own. */
export function BuildSeparateMark({
  deckId,
  build: { id: buildId, name, assembledSeparately },
  ...props
}: BuildMarkProps) {
  const t = useTranslations("builder.builds.dialog");
  return (
    <div className="w-full">
      <BuildMarkBox
        {...props}
        label={t("assembled")}
        accessibleName={t("assembledNamed", { name })}
        isMarked={assembledSeparately}
        failureText={t("assembledFailed")}
        store={(isSeparate) =>
          markDeckBuildSeparate({ deckId, buildId }, isSeparate)
        }
      />
    </div>
  );
}
