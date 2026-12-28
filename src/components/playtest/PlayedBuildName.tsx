"use client";
/**
 * Which build a playtest plays (I-55 7.6), so the player never takes it for the main build: a line
 * under the deck's name for the whole game, and what to know before it starts.
 *
 * Playtest (ui). Both render nothing for the main build, as `SavedVersionName` does for the current
 * deck, so `PlaytestModal` grows no branch.
 *
 * @module components/playtest/PlayedBuildName
 */
import { useTranslations } from "next-intl";

/** The build a playtest plays instead of the main build. */
export interface PlayedBuildShown {
  readonly id: string;
  readonly name: string;
  /** The changes held for a review: the main build's cards are played in their place (I-55 4.4). */
  readonly heldCount: number;
}

interface PlayedBuildProps {
  /** Left out while the main build is played. */
  readonly build: PlayedBuildShown | undefined;
}

/** The build's name, on one line under the deck's. */
export function PlayedBuildName({ build }: PlayedBuildProps) {
  const t = useTranslations("playtest.build");
  if (build === undefined) return null;
  return (
    <p className="truncate text-xs text-[var(--text-secondary)]">
      {t("name", { name: build.name })}
    </p>
  );
}

/** Before the game: which build is played, where its results go, and the changes left out. */
export function PlayedBuildNotice({ build }: PlayedBuildProps) {
  const t = useTranslations("playtest.build");
  if (build === undefined) return null;
  const { name, heldCount } = build;
  return (
    <div className="max-w-md space-y-2 text-center text-sm break-words text-[var(--text-primary)]">
      <p>{t("notice", { name })}</p>
      {heldCount > 0 && <p>{t("held", { count: heldCount })}</p>}
    </div>
  );
}
