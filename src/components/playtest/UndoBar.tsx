"use client";
/**
 * The undo beside the board, and what it took back: a strip under the game with the "Undo"
 * button on a phone or a tablet, where the life panel is a scroll away, and a polite status that
 * names the step at every width (I-07, "Mobile controls").
 *
 * Context: playtest, the UI. `PlaytestModal` mounts it below the board, outside what scrolls. It
 * reads the store itself, so an undo is named whichever way it came: this button, the life
 * panel's, a pending mulligan's or Ctrl+Z.
 * Not responsible for: the undo (`engine/history.ts`) or the step's words, which are the action
 * log's own (`useLogMessageText`).
 *
 * @module components/playtest/UndoBar
 */
import { useTranslations } from "next-intl";
import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/utils";
import { useLogMessageText } from "@/hooks/useLogMessageText";
import type { UndoneStep } from "@/lib/playtest/engine";
import { usePlaytestStore } from "@/lib/playtest/store";

/** The strip while a game is running; nothing before the hand is dealt. */
export function UndoBar() {
  const t = useTranslations("playtest.undo");
  const inGame = usePlaytestStore((state) => state.engine !== null);
  const canUndo = usePlaytestStore(
    (state) => state.engine !== null && state.engine.history.length > 0
  );
  const undone = usePlaytestStore((state) => state.undone);
  const undo = usePlaytestStore((state) => state.undo);
  if (!inGame) return null;

  return (
    <div
      data-testid="playtest-undo-bar"
      className={cn(
        "flex shrink-0 items-center gap-3 border-t border-[var(--line)] px-4 py-1.5 sm:px-6 lg:justify-center",
        // With no button to hold and nothing to say, the strip takes no room.
        undone === null && "lg:border-t-0 lg:py-0"
      )}
    >
      <Button
        variant="secondary"
        className="shrink-0 px-3 py-1.5 text-xs lg:hidden"
        disabled={!canUndo}
        onClick={undo}
      >
        <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
        {t("action")}
      </Button>
      {/* Always in the page: a live region added with its words in it may not be read. */}
      <output className="min-w-0 flex-1 text-xs text-[var(--text-primary)] lg:flex-none">
        {undone !== null && (
          // A new element per undo, so the same move undone twice is said twice.
          <UndoneText key={undone.timestamp} step={undone} />
        )}
      </output>
    </div>
  );
}

/** What the undo took back, cut after three lines so a long list of cards leaves the board room. */
function UndoneText({ step }: { readonly step: UndoneStep }) {
  const t = useTranslations("playtest.undo");
  const lineText = useLogMessageText();
  return (
    <span className="line-clamp-3">
      {step.message === null
        ? t("logChange")
        : t("undone", { step: lineText(step.message) })}
    </span>
  );
}
