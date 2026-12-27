"use client";
/**
 * A button that writes a change set or takes it back (I-76 slices 9 and 10).
 *
 * Deck building (ui). It stays focusable while a write of the page runs, and drops the second click
 * of a double click, which may land once "Add" has become "Undo": it is not a new wish.
 *
 * @module deck/CompletionWriteButton
 */
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useCompletionWriteTurn } from "@/hooks/useCompletionWrites";

interface CompletionWriteButtonProps {
  readonly deckId: string;
  readonly onPress: () => void;
  readonly children: ReactNode;
}

/** Presses only while no other write of the deck, made through this button, runs. */
export function CompletionWriteButton({
  deckId,
  onPress,
  children,
}: CompletionWriteButtonProps) {
  const { isBusy, whenIdle } = useCompletionWriteTurn(deckId);
  return (
    // Not `disabled`, which would drop the keyboard focus while the write runs.
    <Button
      aria-disabled={isBusy}
      className={cn(
        "aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
        TOUCH_MIN_HEIGHT
      )}
      onClick={({ detail }) => {
        if (detail < 2) whenIdle(onPress);
      }}
    >
      {children}
    </Button>
  );
}
