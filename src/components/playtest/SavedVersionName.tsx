"use client";
/**
 * Which saved version a playtest plays (I-07, US-07-14-02), so the player
 * never takes it for the current deck: a line under the deck's name for the
 * whole game, and a sentence before it starts.
 *
 * Playtest (ui). Both render nothing for the current deck, so `PlaytestModal`
 * passes them what it was given and grows no branch.
 *
 * @module components/playtest/SavedVersionName
 */
import { useTranslations } from "next-intl";

/** The saved version a playtest plays instead of the current deck. */
export interface PlayedVersion {
  /** The snapshot a recorded run is filed under. */
  readonly snapshotId: string;
  /** The name the player gave the snapshot. */
  readonly name: string;
}

interface PlayedVersionProps {
  /** Left out while the current deck is played. */
  readonly version: PlayedVersion | undefined;
}

/** The version's name, on one line under the deck's. */
export function SavedVersionName({ version }: PlayedVersionProps) {
  const t = useTranslations("playtest.savedVersion");
  if (version === undefined) return null;
  return (
    <p className="truncate text-xs text-[var(--text-secondary)]">
      {t("name", { name: version.name })}
    </p>
  );
}

/** Before the game: which version is played, and that the deck is safe. */
export function SavedVersionNotice({ version }: PlayedVersionProps) {
  const t = useTranslations("playtest.savedVersion");
  if (version === undefined) return null;
  return (
    <p className="max-w-md text-center text-sm break-words text-[var(--text-primary)]">
      {t("notice", { name: version.name })}
    </p>
  );
}
