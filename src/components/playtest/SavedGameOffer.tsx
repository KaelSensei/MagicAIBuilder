"use client";
/**
 * The saved game, offered back before a new one is dealt (I-07, AC-07-148): what it is, and the
 * button that resumes it, or why it cannot be opened any more.
 *
 * Context: playtest, the UI. The start screen of `PlaytestModal` mounts it above its own choices,
 * so a new game stays one press away. Nothing is shown when the deck has no saved game.
 * Not responsible for: reading or checking the game (`lib/playtest/browser-saved-game-store.ts`).
 *
 * @module components/playtest/SavedGameOffer
 */
import { useId, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import type {
  PlayedVersion,
  SavedGame,
  SavedGameSlot,
} from "@/lib/playtest/saved-game";
import { usePlaytestStore } from "@/lib/playtest/store";
import { SavedVersionName } from "./SavedVersionName";

interface SavedGameOfferProps {
  readonly slot: SavedGameSlot;
  /** The saved version the playtest was opened on, if any. */
  readonly openedVersion: PlayedVersion | undefined;
}

/** The game kept for this account and deck, read once each time the start screen opens. */
export function SavedGameOffer({ slot, openedVersion }: SavedGameOfferProps) {
  const t = useTranslations("playtest.savedGame");
  const findSavedGame = usePlaytestStore((state) => state.findSavedGame);
  const [read] = useState(() => findSavedGame(slot));

  switch (read.kind) {
    case "none":
      return null;
    case "unreadable":
      return (
        <p className="max-w-md text-center text-sm text-[var(--text-primary)]">
          {t(slot.buildId === undefined ? "unreadable" : "buildUnreadable")}
        </p>
      );
    case "game":
      return (
        <OfferedGame
          game={read.game}
          isOpenedOnVersion={openedVersion !== undefined}
          isOfBuild={slot.buildId !== undefined}
        />
      );
    default: {
      const exhaustive: never = read;
      return exhaustive;
    }
  }
}

/** One saved game: when it was saved, how far it went, what it was played with. */
function OfferedGame({
  game,
  isOpenedOnVersion,
  isOfBuild,
}: {
  readonly game: SavedGame;
  readonly isOpenedOnVersion: boolean;
  readonly isOfBuild: boolean;
}) {
  const t = useTranslations("playtest.savedGame");
  const format = useFormatter();
  const titleId = useId();
  const hintId = useId();
  const resumeGame = usePlaytestStore((state) => state.resumeGame);

  return (
    <section
      aria-labelledby={titleId}
      className="w-full max-w-md space-y-2 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4"
    >
      <h3
        id={titleId}
        className="text-sm font-semibold text-[var(--text-primary)]"
      >
        {t("title")}
      </h3>
      <p className="text-sm text-[var(--text-primary)]">
        {t("summary", {
          turn: game.engine.turn,
          life: game.engine.lifeTotal,
          date: format.dateTime(game.savedAt, {
            dateStyle: "medium",
            timeStyle: "short",
          }),
        })}
      </p>
      <SavedVersionName version={game.version ?? undefined} />
      {isOpenedOnVersion && game.version === null && (
        <p className="text-xs text-[var(--text-secondary)]">
          {t("deckItself")}
        </p>
      )}
      <Button
        variant="secondary"
        aria-describedby={hintId}
        onClick={() => resumeGame(game)}
      >
        {t("resume")}
      </Button>
      <p id={hintId} className="text-xs text-[var(--text-secondary)]">
        {t(isOfBuild ? "buildHint" : "hint")}
      </p>
    </section>
  );
}
