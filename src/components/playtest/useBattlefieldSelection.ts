"use client";
/**
 * Which permanents the player has selected to act on together (I-07, US-07-115).
 *
 * Context: playtest, client state. `PlaytestModal` holds it, because three places read it: the
 * battlefield (`BattlefieldZone`), the move keys (`PlaytestKeys`) and Escape, which leaves the
 * selection before it closes the game. The selection belongs to the screen, not to the game: it
 * is no move and writes no log line; the group commands it leads to do.
 * Not responsible for: what a group command does (`lib/playtest/engine/permanent-group.ts`).
 *
 * @module components/playtest/useBattlefieldSelection
 */

import { useCallback, useMemo, useState } from "react";
import type { BattlefieldCard, PlaytestCommand } from "@/lib/playtest/engine";

/** The selection and what changes it. */
export interface BattlefieldSelection {
  /** True while the battlefield offers its checkboxes; never on an empty battlefield. */
  readonly isSelecting: boolean;
  /** The selected permanents still on the battlefield, in the battlefield's order. */
  readonly selectedIds: readonly string[];
  /** Offers the checkboxes, with nothing selected. */
  readonly start: () => void;
  /** Puts the checkboxes away and forgets the selection. */
  readonly stop: () => void;
  /** Selects a permanent or takes it back; offers the checkboxes if they were away. */
  readonly toggle: (cardId: string) => void;
  readonly selectAll: () => void;
  /**
   * Sends a command to the game, and ends the selection when the command sends permanents
   * away. A group tap keeps it, so attackers can be tapped and then untapped.
   */
  readonly dispatch: (command: PlaytestCommand) => void;
}

/**
 * Holds the selection for as long as the playtest is open.
 *
 * A selected permanent that leaves the battlefield another way (an undo, its own Remove button)
 * is left out of `selectedIds`, so a group command never names a card that is not in play.
 *
 * @param battlefield - the permanents in play
 * @param onDispatch - the store's `dispatch`
 */
export function useBattlefieldSelection(
  battlefield: readonly BattlefieldCard[],
  onDispatch: (command: PlaytestCommand) => void
): BattlefieldSelection {
  // Null while the player is not selecting.
  const [chosen, setChosen] = useState<ReadonlySet<string> | null>(null);

  const start = useCallback(() => setChosen(new Set()), []);
  const stop = useCallback(() => setChosen(null), []);
  const toggle = useCallback(
    (cardId: string) =>
      setChosen((current) => {
        const next = new Set(current);
        if (!next.delete(cardId)) next.add(cardId);
        return next;
      }),
    []
  );
  const selectAll = useCallback(
    () => setChosen(new Set(battlefield.map((card) => card.id))),
    [battlefield]
  );
  const dispatch = useCallback(
    (command: PlaytestCommand) => {
      onDispatch(command);
      if (command.type === "movePermanents") stop();
    },
    [onDispatch, stop]
  );

  const isSelecting = chosen !== null && battlefield.length > 0;
  const selectedIds = useMemo(
    () =>
      battlefield.filter((card) => chosen?.has(card.id)).map((card) => card.id),
    [battlefield, chosen]
  );

  return useMemo(
    () => ({
      isSelecting,
      selectedIds,
      start,
      stop,
      toggle,
      selectAll,
      dispatch,
    }),
    [isSelecting, selectedIds, start, stop, toggle, selectAll, dispatch]
  );
}
