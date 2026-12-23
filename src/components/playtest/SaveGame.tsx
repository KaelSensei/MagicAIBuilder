"use client";
/**
 * Saving the running game, and what the player is told about it (I-07, AC-07-148).
 *
 * Context: playtest, the UI. Both stand in the strip under the board (`UndoBar`), which is always
 * on screen, since closing the playtest ends a game that was not saved.
 * Not responsible for: keeping the game (`lib/playtest/store-saved-game.ts`), or offering it back
 * (`SavedGameOffer.tsx`).
 *
 * @module components/playtest/SaveGame
 */
import { Save } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import type { SavedGameSlot } from "@/lib/playtest/saved-game";
import { usePlaytestStore } from "@/lib/playtest/store";
import type { PlayedGame } from "./usePlayedGame";

/** The icon of a button of the strip: a phone has room for the three names side by side, no more. */
export const UNDO_BAR_ICON = "h-3.5 w-3.5 max-sm:hidden";

interface SaveGameButtonProps {
  /** Where the game is kept. */
  readonly slot: SavedGameSlot;
  /** What the game was dealt from. */
  readonly played: Pick<PlayedGame, "format" | "savedVersion">;
}

/** Saves the game as it stands. The game goes on, whether it was saved or not. */
export function SaveGameButton({ slot, played }: SaveGameButtonProps) {
  const t = useTranslations("playtest.savedGame");
  const saveGame = usePlaytestStore((state) => state.saveGame);
  const { format, savedVersion } = played;

  return (
    <Button
      variant="secondary"
      className="shrink-0 px-3 py-1.5 text-xs"
      onClick={() => saveGame(slot, { format, version: savedVersion ?? null })}
    >
      <Save className={UNDO_BAR_ICON} aria-hidden="true" />
      {t("save")}
    </Button>
  );
}

/** Says that the game could not be saved, until it is. */
export function SaveFailedAlert() {
  const t = useTranslations("playtest.savedGame");
  const failed = usePlaytestStore((state) => state.saveNotice === "failed");
  if (!failed) return null;
  return (
    <p
      role="alert"
      className="basis-full py-1 text-xs text-[var(--text-primary)] lg:text-center"
    >
      {t("failed")}
    </p>
  );
}
