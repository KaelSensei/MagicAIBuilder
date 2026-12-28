"use client";
/**
 * What is left to say of a build just created, before the player opens it.
 *
 * Deck building (ui), loaded with the dialogs that create a build.
 *
 * @module builder/builds/CreatedBuild
 */
import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import type { CreatedBuild, DeckBuildSummary } from "@/lib/db/deck-build-api";

/** The printings of a pasted list that were not found. */
export function PrintingsNotFoundNotice({
  build: { name },
  printingsNotFound,
}: CreatedBuild) {
  const t = useTranslations("builder.builds.create");
  return (
    <p role="alert">
      {t("printingsNotFound", { name, names: printingsNotFound.join(", ") })}
    </p>
  );
}

/**
 * That a build made from another deck left that deck as it was (I-55 2.3). It takes the focus of
 * the form it replaces, so that it is read aloud and the keyboard stays in place.
 */
export function BuildFromDeckNotice({
  build: { name, changeCount },
  sourceName: source,
}: {
  readonly build: Pick<DeckBuildSummary, "name" | "changeCount">;
  readonly sourceName: string;
}) {
  const t = useTranslations("builder.builds.create");
  const told = useRef<HTMLParagraphElement>(null);
  useEffect(() => told.current?.focus(), []);
  return (
    <>
      <p ref={told} tabIndex={-1} className="[overflow-wrap:anywhere]">
        {t("createdFromDeck", { name, source })}
      </p>
      {changeCount === 0 && <p>{t("createdSameCards")}</p>}
    </>
  );
}
