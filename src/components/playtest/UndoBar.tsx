"use client";
/**
 * The undo and the redo under the board, and what they did: a strip below the game that never
 * scrolls away, with the two buttons and a polite status that names the move taken back or
 * restored (I-07, "Undo the last zone change").
 *
 * Context: playtest, the UI. `PlaytestModal` mounts it below the board, outside what scrolls. It
 * reads the store itself, so a move is named whichever way it was undone: this button, a pending
 * mulligan's or Ctrl+Z. The button that saves the game stands beside them, and the same status
 * says that the game was saved or resumed (`SaveGame.tsx`): only the last of the two is worth
 * saying.
 * Not responsible for: the undo and the redo (`engine/history.ts`) or the move's words, which are
 * the action log's own (`useLogMessageText`).
 *
 * @module components/playtest/UndoBar
 */
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Redo2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/utils";
import { useLogMessageText } from "@/hooks/useLogMessageText";
import type { HistoryNotice } from "@/lib/playtest/engine";
import { usePlaytestStore } from "@/lib/playtest/store";
import { SaveFailedAlert, UNDO_BAR_ICON } from "./SaveGame";

interface UndoBarProps {
  /** The button that saves the game; null for a visitor, who has no saved game. */
  readonly saveButton: ReactNode;
  /** Whether a build is played, whose saved game is resumed from its own playtest. */
  readonly isBuild?: boolean;
}

/** The strip while a game is running; nothing before the hand is dealt. */
export function UndoBar({ saveButton, isBuild = false }: UndoBarProps) {
  const t = useTranslations("playtest.undo");
  const inGame = usePlaytestStore((state) => state.engine !== null);
  const canUndo = usePlaytestStore(
    (state) => state.engine !== null && state.engine.history.length > 0
  );
  const canRedo = usePlaytestStore(
    (state) => state.engine !== null && state.engine.undoneMoves.length > 0
  );
  const notice = usePlaytestStore((state) => state.historyNotice);
  const undo = usePlaytestStore((state) => state.undo);
  const redo = usePlaytestStore((state) => state.redo);
  const canSave = saveButton !== null;

  // A button disabled under the focus would leave the keyboard nowhere: the other one takes it.
  const undoButton = useRef<HTMLButtonElement>(null);
  const redoButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const focused = document.activeElement;
    if (!canUndo && focused === undoButton.current) redoButton.current?.focus();
    if (!canRedo && focused === redoButton.current) undoButton.current?.focus();
  }, [canUndo, canRedo]);

  if (!inGame) return null;

  return (
    <div
      data-testid="playtest-undo-bar"
      className="flex shrink-0 flex-wrap items-center gap-x-2 border-t border-[var(--line)] px-4 py-1.5 sm:gap-x-3 sm:px-6 lg:justify-center"
    >
      <Button
        variant="secondary"
        className="shrink-0 px-3 py-1.5 text-xs"
        ref={undoButton}
        disabled={!canUndo}
        onClick={undo}
      >
        <Undo2 className={UNDO_BAR_ICON} aria-hidden="true" />
        {t("action")}
      </Button>
      <Button
        variant="secondary"
        className="shrink-0 px-3 py-1.5 text-xs"
        ref={redoButton}
        disabled={!canRedo}
        onClick={redo}
      >
        <Redo2 className={UNDO_BAR_ICON} aria-hidden="true" />
        {t("redo")}
      </Button>
      {saveButton}
      {/* Always in the page: a live region added with its words in it may not be read. */}
      <output
        className={cn(
          "min-w-0 flex-1 text-xs text-[var(--text-primary)] lg:flex-none",
          // Beside three buttons a phone has no room for a sentence: it takes a row of its own.
          canSave && "max-sm:basis-full max-sm:not-empty:pt-1.5"
        )}
      >
        {notice === null ? (
          <SavedGameText isBuild={isBuild} />
        ) : (
          // A new element per move, so two moves that say the same are both said.
          <HistoryNoticeText key={notice.timestamp} notice={notice} />
        )}
      </output>
      <SaveFailedAlert />
    </div>
  );
}

/** That the game was saved, or is back; nothing once the player has moved on. */
function SavedGameText({ isBuild }: { readonly isBuild: boolean }) {
  const t = useTranslations("playtest.savedGame");
  const notice = usePlaytestStore((state) => state.saveNotice);
  if (notice === "saved") return t(isBuild ? "buildSaved" : "saved");
  return notice === "resumed" ? t("resumed") : null;
}

/** What was undone or restored, cut after three lines so a long list leaves the board room. */
function HistoryNoticeText({ notice }: { readonly notice: HistoryNotice }) {
  const t = useTranslations("playtest.undo");
  const lineText = useLogMessageText();
  return (
    <span className="line-clamp-3">
      {t(notice.kind, { step: lineText(notice.message) })}
    </span>
  );
}
